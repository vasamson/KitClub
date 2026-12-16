-- Mise à jour du 16/12 : « Mon épreuve » réservé au forfait Organisateur (plus inclus dans Club ni Club Pro).
-- À lancer une fois dans Supabase > SQL Editor. Sans danger si relancé.
create or replace function public.can_organize(p_club uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select plan in ('admin', 'testeur')
        or (plan = 'organisateur' and (current_period_end is null or public.orga_until(p_club) > now()))
    from subscriptions where club_id = p_club), false);
$$;
revoke all on function public.can_organize(uuid) from public, anon;
grant execute on function public.can_organize(uuid) to authenticated;
