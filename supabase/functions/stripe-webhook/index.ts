// KitClub — webhook Stripe (Supabase Edge Function)
//
// Stripe appelle cette adresse après chaque paiement. C'est le SEUL endroit
// qui active un forfait payant : le navigateur ne peut pas le faire lui-même.
//
// Secrets à définir dans Supabase › Edge Functions › Secrets :
//   STRIPE_SECRET_KEY       clé secrète Stripe (sk_live_… ou sk_test_…)
//   STRIPE_WEBHOOK_SECRET   secret de signature du webhook (whsec_…)
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement.
//
// Côté Stripe, chaque lien de paiement doit recevoir l'identifiant du club :
//   https://buy.stripe.com/…?client_reference_id=<id du club>
// et porter le forfait dans ses métadonnées : plan = club | pro | organisateur
// Les liens « engagement 12 mois » portent en plus : engagement = 12

import Stripe from 'https://esm.sh/stripe@16?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', { apiVersion: '2024-06-20' });
const supabase = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
const PLANS = new Set(['club', 'pro', 'organisateur']);
const ORGA_DAYS = 90; // durée du forfait Organisateur (paiement unique par course)
const ENGAGEMENT_MONTHS = 12; // formule avec engagement

// Date de fin d'engagement : 12 mois après le paiement
function engagementEnd(paidAt: number) {
  const d = new Date(paidAt * 1000);
  d.setUTCMonth(d.getUTCMonth() + ENGAGEMENT_MONTHS);
  return d.toISOString();
}

async function setPlan(clubId: string, fields: Record<string, unknown>) {
  const { error } = await supabase.from('subscriptions')
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq('club_id', clubId);
  if (error) throw error;
}

Deno.serve(async (req) => {
  const signature = req.headers.get('stripe-signature');
  if (!signature) return new Response('Signature manquante', { status: 400 });

  let event: Stripe.Event;
  try {
    // La signature prouve que l'appel vient bien de Stripe
    event = await stripe.webhooks.constructEventAsync(await req.text(), signature, Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '');
  } catch {
    return new Response('Signature invalide', { status: 400 });
  }

  try {
    switch (event.type) {
      // Paiement réussi : on active le forfait du club.
      // « completed » arrive aussi pour un prélèvement pas encore encaissé (payment_status = unpaid) :
      // dans ce cas on attend « async_payment_succeeded ».
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const s = event.data.object as Stripe.Checkout.Session;
        if (s.payment_status !== 'paid' && s.payment_status !== 'no_payment_required') break;
        const clubId = s.client_reference_id;
        const plan = s.metadata?.plan;
        if (!clubId || !plan || !PLANS.has(plan)) break;
        if (plan === 'organisateur') {
          // Paiement unique : le forfait dure ORGA_DAYS jours, puis le club repasse en Découverte
          // (tâche planifiée « fin-organisateur », voir schema.sql). Un club déjà abonné garde son abonnement.
          const { data: cur } = await supabase.from('subscriptions').select('plan').eq('club_id', clubId).maybeSingle();
          if (cur && !['decouverte', 'organisateur'].includes(cur.plan)) break;
          await setPlan(clubId, {
            plan, source: 'stripe',
            stripe_customer_id: typeof s.customer === 'string' ? s.customer : null,
            current_period_end: new Date(Date.now() + ORGA_DAYS * 864e5).toISOString(),
            engagement_end: null,
          });
          break;
        }
        await setPlan(clubId, {
          plan,
          source: 'stripe',
          stripe_customer_id: typeof s.customer === 'string' ? s.customer : null,
          stripe_subscription: typeof s.subscription === 'string' ? s.subscription : null,
          current_period_end: null,
          // s.created : la date reste la même si Stripe renvoie l'événement
          engagement_end: s.metadata?.engagement === String(ENGAGEMENT_MONTHS) ? engagementEnd(s.created) : null,
        });
        break;
      }
      // Abonnement renouvelé ou modifié : on note la date de fin de période.
      // Pendant l'engagement, une résiliation est repoussée à la fin de l'engagement.
      case 'customer.subscription.updated': {
        const sub = event.data.object as Stripe.Subscription;
        const { data } = await supabase.from('subscriptions').select('club_id, engagement_end').eq('stripe_subscription', sub.id).maybeSingle();
        if (!data) break;
        await setPlan(data.club_id, { current_period_end: new Date(sub.current_period_end * 1000).toISOString() });
        const end = data.engagement_end ? Date.parse(data.engagement_end) : 0;
        if (end > Date.now()) {
          const stopAt = sub.cancel_at ? sub.cancel_at * 1000 : sub.cancel_at_period_end ? sub.current_period_end * 1000 : null;
          // marge d'un jour : notre propre mise à jour revient ici sans relancer de modification
          if (stopAt && stopAt < end - 864e5) {
            await stripe.subscriptions.update(sub.id, { cancel_at: Math.floor(end / 1000), proration_behavior: 'none' });
          }
        }
        break;
      }
      // Abonnement résilié ou impayé : retour au forfait Découverte
      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription;
        const { data } = await supabase.from('subscriptions').select('club_id').eq('stripe_subscription', sub.id).maybeSingle();
        if (data) await setPlan(data.club_id, { plan: 'decouverte', source: 'gratuit', stripe_subscription: null, current_period_end: null, engagement_end: null });
        break;
      }
    }
  } catch (err) {
    console.error(err);
    return new Response('Erreur interne', { status: 500 }); // Stripe réessaiera
  }

  return new Response('ok', { status: 200 });
});
