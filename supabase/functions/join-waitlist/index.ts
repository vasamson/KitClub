// KitClub : inscription à la liste d'attente, protégée par le captcha (Supabase Edge Function)
//
// index.html (attente.js) envoie { email, club, token } : token est le jeton Cloudflare Turnstile.
// La fonction vérifie le jeton chez Cloudflare, puis appelle join_waitlist avec la clé serveur.
// Une adresse déjà inscrite répond « ok » comme les autres : on ne révèle pas qui est inscrit.
//
// Secret à créer (Edge Functions › Secrets) : TURNSTILE_SECRET (clé secrète du widget Turnstile).
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement.
// Déploiement : sans vérification JWT (verify_jwt = false), la page n'a pas de compte.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SECRET = (Deno.env.get('TURNSTILE_SECRET') ?? '').trim();
const supabase = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
const ORIGINS = new Set(['https://kitclub.fr', 'https://www.kitclub.fr']);
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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
  if (!SECRET) return json(req, { error: 'config' }, 500);

  let body: { email?: string; club?: string; token?: string } = {};
  try { body = await req.json(); } catch { return json(req, { error: 'body' }, 400); }
  const email = String(body.email ?? '').trim().toLowerCase();
  const club = String(body.club ?? '').trim().slice(0, 120) || null;
  const token = String(body.token ?? '');
  if (email.length < 6 || email.length > 254 || !MAIL.test(email)) return json(req, { error: 'email' }, 400);
  if (!token || token.length > 2048) return json(req, { error: 'captcha' }, 400);

  // 1. Le jeton Turnstile est-il valable ? (usage unique, 5 minutes)
  const form = new FormData();
  form.append('secret', SECRET);
  form.append('response', token);
  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (ip) form.append('remoteip', ip);
  let ok = false;
  let codes: string[] = [];
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
    const v = await r.json();
    codes = Array.isArray(v['error-codes']) ? v['error-codes'].map(String).slice(0, 5) : [];
    ok = v.success === true && (!v.hostname || ['kitclub.fr', 'www.kitclub.fr'].includes(v.hostname));
    if (v.success === true && !ok) codes = ['hostname'];
  } catch { ok = false; codes = ['fetch']; }
  // Les codes Cloudflare (ex. invalid-input-secret) ne révèlent rien de sensible et aident à dépanner
  if (!ok) return json(req, { error: 'captcha', codes }, 403);

  // 2. Inscription (doublon : succès silencieux)
  const { error } = await supabase.rpc('join_waitlist', { p_email: email, p_club: club });
  if (error) return json(req, { error: 'db' }, 500);
  return json(req, { ok: true });
});
