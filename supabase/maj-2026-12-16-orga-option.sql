-- Mise à jour du 16/12 : un club abonné (Club ou Club Pro) peut acheter l'Organisateur en plus.
-- À lancer dans Supabase > SQL Editor AVANT de redéployer stripe-webhook. Sans danger si relancé.
alter table public.subscriptions add column if not exists orga_end timestamptz;

create or replace function public.orga_until(p_club uuid)
returns timestamptz language sql stable security definer set search_path = public as $$
  select case when x.fin is null then null else greatest(x.fin,
    (select max(r.race_date)::timestamptz + interval '31 days' from races r
      where r.club_id = p_club and r.created_at <= x.fin
        and r.race_date <= (x.fin + interval '1 year')::date)) end
  from (select case when plan = 'organisateur' then current_period_end else orga_end end as fin
          from subscriptions where club_id = p_club) x;
$$;

create or replace function public.can_organize(p_club uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select plan in ('admin', 'testeur')
        or (plan = 'organisateur' and current_period_end is null)
        or coalesce(public.orga_until(p_club) > now(), false)
    from subscriptions where club_id = p_club), false);
$$;
