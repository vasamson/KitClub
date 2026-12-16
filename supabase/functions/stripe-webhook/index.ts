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

// Journal des paiements pour le tableau de bord (pilotage.html). Un événement Stripe = une ligne,
// même si Stripe le renvoie plusieurs fois. Une erreur ici ne bloque jamais l'activation du forfait.
async function logEvent(id: string, fields: Record<string, unknown>) {
  const { error } = await supabase.from('billing_events').upsert({ id, ...fields }, { onConflict: 'id', ignoreDuplicates: true });
  if (error) console.error('billing_events', error);
}

// Frais Stripe d'un paiement (au mieux : null si Stripe ne les a pas encore calculés)
async function feeOf(charge: unknown) {
  try {
    const id = typeof charge === 'string' ? charge : (charge as { id?: string } | null)?.id;
    if (!id) return null;
    const c = await stripe.charges.retrieve(id, { expand: ['balance_transaction'] });
    const bt = c.balance_transaction as Stripe.BalanceTransaction | null;
    return bt && typeof bt === 'object' ? bt.fee : null;
  } catch { return null; }
}

// Stripe a déplacé certains champs dans ses versions récentes (2025+). Le webhook est réglé
// sur la version du compte : on lit les deux formes, ancienne et nouvelle.
// deno-lint-ignore no-explicit-any
type Loose = any;
function periodEndOf(sub: Loose): number | null {
  return sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end ?? null;
}
function invoiceSubId(inv: Loose): string | null {
  const id = inv.subscription ?? inv.parent?.subscription_details?.subscription ?? null;
  return typeof id === 'string' ? id : (id?.id ?? null);
}
async function invoiceCharge(inv: Loose): Promise<unknown> {
  if (inv.charge) return inv.charge;
  let pi = inv.payment_intent ?? inv.payments?.data?.find((p: Loose) => p.status === 'paid')?.payment?.payment_intent;
  if (!pi && inv.id) {
    // Les appels de ce code utilisent l'ancienne version d'API, où la facture porte encore « charge »
    try {
      const old: Loose = await stripe.invoices.retrieve(inv.id);
      if (old.charge) return old.charge;
      pi = old.payment_intent;
    } catch { /* frais inconnus */ }
  }
  const piId = typeof pi === 'string' ? pi : pi?.id;
  if (!piId) return null;
  try { return (await stripe.paymentIntents.retrieve(piId)).latest_charge; } catch { return null; }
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
          const { data: cur, error: curError } = await supabase.from('subscriptions').select('plan, orga_end').eq('club_id', clubId).maybeSingle();
          if (curError) throw curError; // surtout ne pas écraser un abonnement : Stripe réessaiera
          const until = Date.now() + ORGA_DAYS * 864e5;
          if (cur && !['decouverte', 'organisateur'].includes(cur.plan)) {
            await logEvent(event.id, {
              kind: 'payment', amount_cents: s.amount_total ?? 0, plan,
              stripe_customer: typeof s.customer === 'string' ? s.customer : null,
            });
            if (cur.plan === 'club' || cur.plan === 'pro') {
              // Club abonné : l'Organisateur s'ajoute à son abonnement, qui ne change pas
              await setPlan(clubId, { orga_end: new Date(Math.max(until, Date.parse(cur.orga_end ?? '') || 0)).toISOString() });
            } else if (typeof s.payment_intent === 'string') {
              // Accès administrateur ou testeur : déjà tout ouvert, on rembourse
              try {
                await stripe.refunds.create({ payment_intent: s.payment_intent, reason: 'duplicate' }, { idempotencyKey: `kc-refund-${s.id}` });
              } catch (err) { console.error('remboursement organisateur', err); }
            }
            break;
          }
          await setPlan(clubId, {
            plan, source: 'stripe',
            stripe_customer_id: typeof s.customer === 'string' ? s.customer : null,
            current_period_end: new Date(Date.now() + ORGA_DAYS * 864e5).toISOString(),
            engagement_end: null, mrr_cents: null, formula: null,
          });
          let charge: unknown = null;
          if (typeof s.payment_intent === 'string') {
            try { charge = (await stripe.paymentIntents.retrieve(s.payment_intent)).latest_charge; } catch { /* frais inconnus */ }
          }
          await logEvent(event.id, {
            kind: 'payment', amount_cents: s.amount_total ?? 0, fee_cents: await feeOf(charge), plan,
            stripe_customer: typeof s.customer === 'string' ? s.customer : null,
          });
          break;
        }
        // Valeur mensuelle de l'abonnement (un annuel compte pour 1/12) : les encaissements
        // eux-mêmes sont notés à chaque facture payée (invoice.paid), plus bas.
        let mrr: number | null = null;
        let periodEnd: number | null = null;
        let formula: string | null = s.metadata?.engagement === String(ENGAGEMENT_MONTHS) ? 'engage' : null;
        if (typeof s.subscription === 'string') {
          try {
            const sub = await stripe.subscriptions.retrieve(s.subscription);
            const item = sub.items.data[0];
            const cents = (item?.price.unit_amount ?? 0) * (item?.quantity ?? 1);
            const yearly = item?.price.recurring?.interval === 'year';
            mrr = Math.round(yearly ? cents / 12 : cents);
            formula ??= yearly ? 'an' : 'mois';
            periodEnd = periodEndOf(sub);
          } catch (err) { console.error('mrr', err); }
        }
        // Abonnement déjà en cours pour ce club (passage de Club à Club Pro, double clic…)
        const { data: before, error: beforeError } = await supabase.from('subscriptions').select('plan, stripe_subscription, current_period_end').eq('club_id', clubId).maybeSingle();
        if (beforeError) throw beforeError;
        // Organisateur en cours au moment de s'abonner : le club garde sa course jusqu'au bout
        const orga = before?.plan === 'organisateur' && before.current_period_end ? { orga_end: before.current_period_end } : {};
        await setPlan(clubId, {
          plan,
          ...orga,
          mrr_cents: mrr,
          formula,
          source: 'stripe',
          stripe_customer_id: typeof s.customer === 'string' ? s.customer : null,
          stripe_subscription: typeof s.subscription === 'string' ? s.subscription : null,
          current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
          // s.created : la date reste la même si Stripe renvoie l'événement
          engagement_end: s.metadata?.engagement === String(ENGAGEMENT_MONTHS) ? engagementEnd(s.created) : null,
          cancel_at: null,
        });
        // Filet de sécurité (le tableau de bord n'affiche plus les offres à un club abonné) :
        // l'ancien abonnement ne se renouvelle plus. Il s'arrête à la fin de la période déjà payée,
        // donc rien n'est perdu ni prélevé deux fois ensuite. Le nouvel abonnement est déjà enregistré :
        // la fin de l'ancien ne touchera pas au forfait du club.
        const old = before?.stripe_subscription;
        if (old && old !== s.subscription) {
          try { await stripe.subscriptions.update(old, { cancel_at_period_end: true }); }
          catch (err) { console.error('ancien abonnement', old, err); }
        }
        break;
      }
      // Abonnement renouvelé ou modifié : on note la date de fin de période.
      // Pendant l'engagement, une résiliation est repoussée à la fin de l'engagement.
      case 'customer.subscription.updated': {
        const sub = event.data.object as Stripe.Subscription;
        const { data } = await supabase.from('subscriptions').select('club_id, engagement_end').eq('stripe_subscription', sub.id).maybeSingle();
        if (!data) break;
        const periodEnd = periodEndOf(sub);
        // Résiliation programmée (depuis le portail) : date affichée au club, « Se termine le … »
        const cancelAt = sub.cancel_at ?? (sub.cancel_at_period_end ? periodEnd : null);
        await setPlan(data.club_id, {
          ...(periodEnd ? { current_period_end: new Date(periodEnd * 1000).toISOString() } : {}),
          cancel_at: cancelAt ? new Date(cancelAt * 1000).toISOString() : null,
        });
        const end = data.engagement_end ? Date.parse(data.engagement_end) : 0;
        if (end > Date.now()) {
          const stopAt = sub.cancel_at ? sub.cancel_at * 1000 : (sub.cancel_at_period_end && periodEnd) ? periodEnd * 1000 : null;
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
        const { data } = await supabase.from('subscriptions').select('club_id, plan, mrr_cents').eq('stripe_subscription', sub.id).maybeSingle();
        await logEvent(event.id, {
          kind: 'cancel', amount_cents: -(data?.mrr_cents ?? 0), plan: data?.plan ?? null,
          stripe_customer: typeof sub.customer === 'string' ? sub.customer : null, stripe_subscription: sub.id,
        });
        if (data) await setPlan(data.club_id, { plan: 'decouverte', source: 'gratuit', stripe_subscription: null, current_period_end: null, engagement_end: null, mrr_cents: null, formula: null, cancel_at: null });
        break;
      }
      // Facture d'abonnement payée (la première comme les suivantes) : argent encaissé
      case 'invoice.paid': {
        const inv = event.data.object as Stripe.Invoice;
        if (!inv.amount_paid) break;
        const subId = invoiceSubId(inv);
        // Facture d'un paiement unique (forfait Organisateur) : déjà notée au paiement (checkout), on ne la compte pas deux fois
        if (!subId) break;
        const { data } = subId ? await supabase.from('subscriptions').select('plan').eq('stripe_subscription', subId).maybeSingle() : { data: null };
        await logEvent(event.id, {
          kind: 'payment', amount_cents: inv.amount_paid, fee_cents: await feeOf(await invoiceCharge(inv)),
          plan: data?.plan ?? inv.lines?.data?.[0]?.metadata?.plan ?? null,
          stripe_customer: typeof inv.customer === 'string' ? inv.customer : null, stripe_subscription: subId,
        });
        break;
      }
      // Prélèvement refusé (carte expirée…) : Stripe réessaie tout seul, on le signale dans « À faire »
      case 'invoice.payment_failed': {
        const inv = event.data.object as Stripe.Invoice;
        const subId = invoiceSubId(inv);
        const { data } = subId ? await supabase.from('subscriptions').select('plan').eq('stripe_subscription', subId).maybeSingle() : { data: null };
        await logEvent(event.id, {
          kind: 'failed', amount_cents: inv.amount_due ?? 0, plan: data?.plan ?? null,
          stripe_customer: typeof inv.customer === 'string' ? inv.customer : null, stripe_subscription: subId,
        });
        break;
      }
      // Remboursement : compté en négatif dans l'argent encaissé
      case 'charge.refunded': {
        const ch = event.data.object as Stripe.Charge;
        await logEvent(event.id, {
          kind: 'refund', amount_cents: -(ch.amount_refunded ?? 0),
          stripe_customer: typeof ch.customer === 'string' ? ch.customer : null,
        });
        break;
      }
    }
  } catch (err) {
    console.error(err);
    return new Response('Erreur interne', { status: 500 }); // Stripe réessaiera
  }

  return new Response('ok', { status: 200 });
});
