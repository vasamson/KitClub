-- ============================================================
-- Captcha de la liste d'attente (2026-12-14)
-- À lancer UNIQUEMENT quand la fonction join-waitlist est déployée,
-- que le secret TURNSTILE_SECRET est en place et qu'une inscription test
-- sur kitclub.fr a marché. Avant, la page passe encore par join_waitlist.
-- ============================================================
-- La page ne peut plus appeler join_waitlist directement : seule la fonction
-- join-waitlist (clé serveur, après vérification du captcha) le peut.
revoke execute on function public.join_waitlist(text, text) from anon, authenticated;
grant execute on function public.join_waitlist(text, text) to service_role;
