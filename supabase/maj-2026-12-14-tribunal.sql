-- KitClub : corrections du tribunal (14 décembre 2026)
-- À lancer une fois dans Supabase › SQL Editor. Sans danger si relancé.

-- 1. Engagés : supprimer suit les mêmes règles que modifier
--    (bénévole du club ET forfait Organisateur ou Club encore actif).
drop policy if exists "engagés supprimés par le club" on public.race_entries;
create policy "engagés supprimés par le club" on public.race_entries for delete
  using (is_member(club_id) and can_organize(club_id));

-- 2. Invitations : le serveur vérifie qu'il reste une place
--    (bénévoles + invitations en attente < places du forfait).
create or replace function public.club_has_seat(p_club uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select (select count(*) from club_members where club_id = p_club)
       + (select count(*) from club_invites where club_id = p_club)
       < seat_limit((select plan from subscriptions where club_id = p_club));
$$;
revoke all on function public.club_has_seat(uuid) from public, anon;
grant execute on function public.club_has_seat(uuid) to authenticated;

drop policy if exists "admin invite" on public.club_invites;
create policy "admin invite" on public.club_invites for insert
  with check (is_admin(club_id) and club_has_seat(club_id));
