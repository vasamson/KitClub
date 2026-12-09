// KitClub — chiffres Stripe en direct pour Pilotage (Supabase Edge Function)
//
// pilotage.html appelle cette fonction avec la session du patron. Elle vérifie que le compte
// figure dans la table site_owners, puis lit Stripe : solde, virements, abonnements, litiges.
// Lecture seule : aucune opération n'est faite sur le compte Stripe.
//
// Secrets utilisés (déjà en place pour le webhook) : STRIPE_SECRET_KEY.
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement.

import Stripe from 'https://esm.sh/stripe@16?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const KEY = Deno.env.get('STRIPE_SECRET_KEY') ?? '';
const stripe = new Stripe(KEY, { apiVersion: '2024-06-20' });
const supabase = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
const ORIGINS = new Set(['https://kitclub.fr', 'https://www.kitclub.fr']);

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

// Chaque lecture Stripe est isolée : si une permission manque, le reste s'affiche quand même
async function safe<T>(fn: () => Promise<T>): Promise<T | null> {
  try { return await fn(); } catch (e) { console.error((e as Error).message); return null; }
}
const eur = (list: { amount: number; currency: string }[] | undefined) =>
  (list ?? []).filter((x) => x.currency === 'eur').reduce((a, x) => a + x.amount, 0);

async function countSubs(status: Stripe.SubscriptionListParams.Status) {
  let n = 0; let atEnd = 0; let after: string | undefined;
  for (let page = 0; page < 10; page++) {
    const r = await stripe.subscriptions.list({ status, limit: 100, starting_after: after });
    n += r.data.length; atEnd += r.data.filter((s) => s.cancel_at_period_end).length;
    if (!r.has_more) break;
    after = r.data[r.data.length - 1].id;
  }
  return { n, atEnd };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });

  // 1. Le compte connecté doit être celui du patron
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: u } = await supabase.auth.getUser(token);
  if (!u?.user) return json(req, { error: 'auth' }, 401);
  const { data: owner } = await supabase.from('site_owners').select('user_id').eq('user_id', u.user.id).maybeSingle();
  if (!owner) return json(req, { error: 'forbidden' }, 403);
  if (!KEY) return json(req, { error: 'no_key' }, 500);

  // 2. Lectures Stripe en parallèle
  const since30 = Math.floor(Date.now() / 1000) - 30 * 86400;
  const [balance, payouts, active, pastDue, disputes, charges] = await Promise.all([
    safe(() => stripe.balance.retrieve()),
    safe(() => stripe.payouts.list({ limit: 10 })),
    safe(() => countSubs('active')),
    safe(() => countSubs('past_due')),
    safe(() => stripe.disputes.list({ limit: 20 })),
    safe(() => stripe.charges.list({ limit: 100, created: { gte: since30 } })),
  ]);

  const upcoming = payouts?.data.filter((p) => p.status === 'pending' || p.status === 'in_transit').sort((a, b) => a.arrival_date - b.arrival_date)[0] ?? null;
  const lastPaid = payouts?.data.find((p) => p.status === 'paid') ?? null;
  const ok = charges?.data.filter((c) => c.status === 'succeeded') ?? null;

  return json(req, {
    live: KEY.startsWith('sk_live') || KEY.startsWith('rk_live'),
    balance: balance ? { available: eur(balance.available), pending: eur(balance.pending) } : null,
    next_payout: upcoming ? { amount: upcoming.amount, arrival: upcoming.arrival_date, status: upcoming.status } : null,
    last_payout: lastPaid ? { amount: lastPaid.amount, arrival: lastPaid.arrival_date } : null,
    subs: active ? { active: active.n, ending: active.atEnd, past_due: pastDue?.n ?? null } : null,
    disputes: disputes ? disputes.data.filter((d) => ['warning_needs_response', 'needs_response', 'under_review', 'warning_under_review'].includes(d.status)).length : null,
    charges_30d: ok ? { n: ok.length, gross: ok.reduce((a, c) => a + c.amount, 0), refunded: ok.reduce((a, c) => a + c.amount_refunded, 0), failed: charges!.data.filter((c) => c.status === 'failed').length } : null,
    at: new Date().toISOString(),
  });
});
