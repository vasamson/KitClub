-- =========================================================
-- Mise à jour du 11 décembre 2026 : réseaux et infos du club
-- (page Logo et couleurs, partie « Réseaux et infos »)
-- À lancer une fois dans Supabase > SQL Editor. Sans danger si relancé.
-- =========================================================
alter table public.clubs add column if not exists discipline text;
alter table public.clubs add column if not exists city       text;
alter table public.clubs add column if not exists instagram  text;
alter table public.clubs add column if not exists facebook   text;
alter table public.clubs add column if not exists website    text;

alter table public.clubs drop constraint if exists clubs_discipline_ok;
alter table public.clubs add constraint clubs_discipline_ok
  check (discipline is null or discipline in ('route', 'vtt', 'cyclocross', 'piste', 'bmx', 'gravel', 'plusieurs'));
alter table public.clubs drop constraint if exists clubs_infos_len;
alter table public.clubs add constraint clubs_infos_len check (
  coalesce(char_length(city), 0) <= 80 and coalesce(char_length(instagram), 0) <= 60
  and coalesce(char_length(facebook), 0) <= 200 and coalesce(char_length(website), 0) <= 200);
-- Liens web uniquement (pas de « javascript: » ou autre)
alter table public.clubs drop constraint if exists clubs_links_ok;
alter table public.clubs add constraint clubs_links_ok check (
  (website is null or website = '' or website ~* '^https?://')
  and (facebook is null or facebook = '' or facebook !~* '^[a-z]+:' or facebook ~* '^https?://'));
