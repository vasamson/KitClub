-- =========================================================
-- Mise à jour : espace Organisateur, version 2 (après relecture)
-- À lancer une fois dans Supabase > SQL Editor, APRÈS maj-2026-12-12-organisateur.sql.
-- Sans danger si relancé.
-- =========================================================

-- ---------- 1. Durée du forfait Organisateur ----------
-- 90 jours après le paiement, et au moins jusqu'à 30 jours après la date de la course
-- (course créée pendant le forfait, au plus un an après la fin du forfait).
create or replace function public.orga_until(p_club uuid)
returns timestamptz language sql stable security definer set search_path = public as $$
  select greatest(s.current_period_end,
    (select max(r.race_date)::timestamptz + interval '31 days' from races r
      where r.club_id = p_club and r.created_at <= s.current_period_end
        and r.race_date <= (s.current_period_end + interval '1 year')::date))
  from subscriptions s where s.club_id = p_club;
$$;
revoke all on function public.orga_until(uuid) from public, anon;
grant execute on function public.orga_until(uuid) to authenticated;

-- ---------- 2. Qui peut organiser : Club, Club Pro, Organisateur en cours, testeur, administrateur ----------
create or replace function public.can_organize(p_club uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select plan in ('admin', 'testeur', 'club', 'pro')
        or (plan = 'organisateur' and (current_period_end is null or public.orga_until(p_club) > now()))
    from subscriptions where club_id = p_club), false);
$$;
revoke all on function public.can_organize(uuid) from public, anon;
grant execute on function public.can_organize(uuid) to authenticated;

-- Le club repasse en Découverte seulement quand la course est passée depuis 30 jours
select cron.unschedule('fin-organisateur') where exists (select 1 from cron.job where jobname = 'fin-organisateur');
select cron.schedule('fin-organisateur', '7 * * * *', $job$
  update public.subscriptions
     set plan = 'decouverte', source = 'gratuit', current_period_end = null, updated_at = now()
   where plan = 'organisateur' and current_period_end is not null and public.orga_until(club_id) < now();
$job$);

-- ---------- 3. Limites de taille ----------
alter table public.races drop constraint if exists races_starts_size;
alter table public.races add constraint races_starts_size check (octet_length(starts::text) <= 8000);
alter table public.races drop constraint if exists races_todo_size;
alter table public.races add constraint races_todo_size check (octet_length(todo::text) <= 8000);

-- Pas plus de 30 épreuves par club
create or replace function public.races_quota()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from races where club_id = new.club_id) >= 30 then
    raise exception 'Trop d''épreuves pour ce club' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists races_quota on public.races;
create trigger races_quota before insert on public.races
  for each row execute function public.races_quota();
revoke all on function public.races_quota() from public, anon, authenticated;

-- Le quota de 2 000 engagés ne bloque plus la mise à jour d'un engagé existant (upsert)
create or replace function public.race_entries_quota()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from race_entries where id = new.id) then return new; end if;
  if (select count(*) from race_entries where race_id = new.race_id) >= 2000 then
    raise exception 'Trop d''engagés pour cette épreuve' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- ---------- 4. La date « mis à jour » de la page suit les engagés et les résultats ----------
create or replace function public.race_entries_touch()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update races set updated_at = now() where id = coalesce(new.race_id, old.race_id) and updated_at < now();
  return null;
end $$;
drop trigger if exists race_entries_touch on public.race_entries;
create trigger race_entries_touch after insert or update or delete on public.race_entries
  for each row execute function public.race_entries_touch();
revoke all on function public.race_entries_touch() from public, anon, authenticated;

-- ---------- 5. Liste des engagés publique ou non ----------
alter table public.races add column if not exists show_entries boolean not null default true;

-- ---------- 6. Suppression d'une épreuve : responsable du club seulement ----------
drop policy if exists "épreuves supprimées par le club" on public.races;
create policy "épreuves supprimées par le club" on public.races for delete using (is_admin(club_id));

-- Forfait terminé : le club peut toujours mettre sa page hors ligne
create or replace function public.race_unpublish(p_race uuid)
returns void language sql security definer set search_path = public as $$
  update races set published = false where id = p_race and is_member(club_id);
$$;
revoke all on function public.race_unpublish(uuid) from public, anon;
grant execute on function public.race_unpublish(uuid) to authenticated;

-- ---------- 7. Page publique : engagés masquables ----------
create or replace function public.public_race(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', r.name, 'date', r.race_date, 'place', r.place, 'federation', r.federation,
    'circuit', r.circuit, 'info', r.info, 'starts', r.starts, 'updated', r.updated_at,
    'show_entries', r.show_entries,
    'club', json_build_object('name', c.name, 'c1', c.color1, 'c2', c.color2, 'sponsors', c.sponsors,
                              'instagram', c.instagram, 'website', c.website),
    'entries', coalesce((select json_agg(json_build_object(
        's', e.start_id, 'bib', e.bib, 'first', e.first_name, 'last', e.last_name, 'team', e.team,
        'rank', e.rank, 'status', nullif(e.status, ''))
      order by e.start_id, e.rank nulls last, e.bib nulls last, e.last_name)
      from race_entries e where e.race_id = r.id
        and (r.show_entries or e.rank is not null or e.status in ('dnf', 'dsq'))), '[]'::json))
  from races r join clubs c on c.id = r.club_id
  where r.slug = lower(p_slug) and r.published;
$$;
revoke all on function public.public_race(text) from public;
grant execute on function public.public_race(text) to anon, authenticated;

-- ---------- 8. Les numéros de licence sont effacés 6 mois après la course ----------
select cron.unschedule('licences-effacees') where exists (select 1 from cron.job where jobname = 'licences-effacees');
select cron.schedule('licences-effacees', '17 3 * * *', $job$
  update public.race_entries e set licence = ''
    from public.races r
   where r.id = e.race_id and e.licence <> '' and r.race_date < current_date - 180;
$job$);
