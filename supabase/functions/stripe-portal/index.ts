// KitClub : portail client Stripe et liste des factures (Supabase Edge Function)
//
// tableau-de-bord.html appelle cette fonction avec la session du club. Elle vérifie que le compte
// est administrateur du club et retrouve son client Stripe, puis :
//   { action: 'invoices' } → liste des factures et reçus (lecture seule), affichée dans Mon compte ;
//   sinon                  → session du portail : carte ou prélèvement, adresse, résiliation.
// KitClub ne voit jamais les coordonnées bancaires : tout se passe chez Stripe.
//
// Secrets utilisés (déjà en place pour le webhook) : STRIPE_SECRET_KEY.
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement.

import Stripe from 'https://esm.sh/stripe@16?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const KEY = Deno.env.get('STRIPE_SECRET_KEY') ?? '';
const stripe = new Stripe(KEY, { apiVersion: '2024-06-20' });
const supabase = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
const ORIGINS = new Set(['https://kitclub.fr', 'https://www.kitclub.fr']);
const RETURN_URL = 'https://kitclub.fr/tableau-de-bord.html#abonnement';

function cors(req: Request) {
  const o = req.headers.get('origin') ?? '';
  return {
    'Access-Control-Allow-Origin': ORIGINS.has(o) ? o : 'https://kitclub.fr',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}
const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return json(req, { error: 'method' }, 405);

  // 1. Compte connecté
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: u } = await supabase.auth.getUser(token);
  if (!u?.user) return json(req, { error: 'auth' }, 401);

  // 2. Seul l'administrateur du club gère le paiement
  const { data: me } = await supabase.from('club_members').select('club_id, role').eq('user_id', u.user.id).eq('role', 'admin').limit(1).maybeSingle();
  if (!me) return json(req, { error: 'forbidden' }, 403);

  // 3. Client Stripe du club (posé par le webhook au premier paiement)
  const { data: sub } = await supabase.from('subscriptions').select('stripe_customer_id').eq('club_id', me.club_id).maybeSingle();
  const customer = sub?.stripe_customer_id;
  if (!customer) return json(req, { error: 'no_customer' }, 404);
  if (!KEY) return json(req, { error: 'no_key' }, 500);

  let action = '';
  try { action = String((await req.json())?.action ?? ''); } catch { /* corps vide : portail */ }

  // 4a. Factures et paiements du club (lecture seule)
  if (action === 'invoices') {
    try {
      const [invoices, charges] = await Promise.all([
        stripe.invoices.list({ customer, limit: 24, expand: ['data.charge'] }),
        stripe.charges.list({ customer, limit: 24 }),
      ]);
      const subOf = (i: unknown) => {
        const x = i as { subscription?: unknown; parent?: { subscription_details?: { subscription?: unknown } } };
        return x.subscription ?? x.parent?.subscription_details?.subscription ?? null;
      };
      // Factures d'un paiement unique (Organisateur) : le reçu du même paiement ne doit pas apparaître en double
      const oneOff = invoices.data.filter((i) => !subOf(i) && i.status === 'paid')
        .map((i) => ({ cents: i.amount_paid, at: i.status_transitions?.paid_at ?? i.created }));
      const rows = invoices.data
        .filter((i) => i.status !== 'draft' && i.status !== 'void')
        .map((i) => {
          const ch = (i as unknown as { charge?: Stripe.Charge | string | null }).charge;
          const charge = ch && typeof ch === 'object' ? ch : null;
          return {
            at: i.status_transitions?.paid_at ?? i.created,
            label: subOf(i) ? 'Abonnement KitClub' : 'Forfait Organisateur',
            number: i.number,
            cents: i.amount_paid || i.total,
            status: charge?.refunded ? 'refunded' : i.status === 'paid' ? 'paid' : 'due',
            pdf: i.invoice_pdf ?? null,
            receipt: charge?.receipt_url ?? null,
          };
        });
      // Paiements sans facture (forfait Organisateur, paiement unique) : reçu seul
      const billed = new Set(invoices.data.map((i) => {
        const ch = (i as unknown as { charge?: Stripe.Charge | string | null }).charge;
        return typeof ch === 'string' ? ch : ch?.id;
      }));
      charges.data
        .filter((c) => c.status === 'succeeded' && !billed.has(c.id) && !(c as unknown as { invoice?: unknown }).invoice
          && !oneOff.some((o) => o.cents === c.amount && Math.abs(o.at - c.created) < 3600))
        .forEach((c) => rows.push({
          at: c.created, label: 'Paiement KitClub', number: null, cents: c.amount,
          status: c.refunded ? 'refunded' : 'paid', pdf: null, receipt: c.receipt_url ?? null,
        }));
      rows.sort((a, b) => b.at - a.at);
      return json(req, { invoices: rows });
    } catch (e) {
      console.error((e as Error).message);
      return json(req, { error: 'stripe' }, 502);
    }
  }

  // 4b. Session du portail, valable quelques minutes et pour ce seul client
  try {
    const session = await stripe.billingPortal.sessions.create({ customer, return_url: RETURN_URL, locale: 'fr' });
    return json(req, { url: session.url });
  } catch (e) {
    console.error((e as Error).message);
    return json(req, { error: 'stripe' }, 502);
  }
});
