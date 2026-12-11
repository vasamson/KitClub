-- =========================================================
-- Mise à jour : espace Organisateur (épreuves, engagés, résultats, page publique)
-- À lancer une fois dans Supabase > SQL Editor. Sans danger si relancé.
-- =========================================================

-- ---------- 1. Qui peut organiser : forfait Organisateur (non expiré), testeur ou administrateur ----------
create or replace function public.can_organize(p_club uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select plan in ('admin', 'testeur')
        or (plan = 'organisateur' and (current_period_end is null or current_period_end > now()))
    from subscriptions where club_id = p_club), false);
$$;
revoke all on function public.can_organize(uuid) from public, anon;
grant execute on function public.can_organize(uuid) to authenticated;

-- ---------- 2. Les épreuves ----------
create table if not exists public.races (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 120),
  race_date   date,
  place       text check (char_length(place) <= 120),
  federation  text check (federation is null or federation in ('ffc', 'ufolep', 'ffvelo', 'fsgt', 'autre')),
  circuit     text check (char_length(circuit) <= 200),
  info        text check (char_length(info) <= 2000),
  -- Départs : [{ "id": "a1", "label": "Open 3", "time": "13:00", "laps": "12 tours" }]
  starts      jsonb not null default '[]'::jsonb check (jsonb_typeof(starts) = 'array' and jsonb_array_length(starts) <= 20),
  -- Liste à faire : [{ "t": "Arbitres confirmés", "done": true }]
  todo        jsonb not null default '[]'::jsonb check (jsonb_typeof(todo) = 'array' and jsonb_array_length(todo) <= 40),
  slug        text unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 60),
  published   boolean not null default false,
  created_by  uuid default auth.uid() references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists races_club_idx on public.races (club_id, race_date desc);

drop trigger if exists races_touch on public.races;
create trigger races_touch before update on public.races
  for each row execute function public.touch_updated_at();

-- Une épreuve reste dans son club
create or replace function public.races_keep_club()
returns trigger language plpgsql set search_path = public as $$
begin
  new.club_id := old.club_id;
  new.created_by := old.created_by;
  return new;
end $$;
drop trigger if exists races_keep_club on public.races;
create trigger races_keep_club before update on public.races
  for each row execute function public.races_keep_club();

-- ---------- 3. Les engagés (et leur place à l'arrivée) ----------
create table if not exists public.race_entries (
  id          uuid primary key default gen_random_uuid(),
  race_id     uuid not null references public.races(id) on delete cascade,
  club_id     uuid not null references public.clubs(id) on delete cascade,
  start_id    text not null check (char_length(start_id) between 1 and 20),
  bib         integer check (bib between 1 and 9999),
  first_name  text not null default '' check (char_length(first_name) <= 60),
  last_name   text not null check (char_length(last_name) between 1 and 80),
  team        text not null default '' check (char_length(team) <= 120),
  licence     text not null default '' check (char_length(licence) <= 30),  -- jamais affiché publiquement
  paid        boolean not null default false,
  rank        integer check (rank between 1 and 999),
  status      text not null default '' check (status in ('', 'dnf', 'dns', 'dsq')),
  created_at  timestamptz not null default now()
);
create index if not exists race_entries_race_idx on public.race_entries (race_id, start_id);
create unique index if not exists race_entries_bib_uq on public.race_entries (race_id, bib) where bib is not null;

-- Le club d'un engagé est toujours celui de l'épreuve
create or replace function public.race_entries_club()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.club_id := (select club_id from races where id = new.race_id);
  if tg_op = 'UPDATE' then new.race_id := old.race_id; new.club_id := old.club_id; end if;
  return new;
end $$;
drop trigger if exists race_entries_club on public.race_entries;
create trigger race_entries_club before insert or update on public.race_entries
  for each row execute function public.race_entries_club();

-- Pas plus de 2 000 engagés par épreuve
create or replace function public.race_entries_quota()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from race_entries where race_id = new.race_id) >= 2000 then
    raise exception 'Trop d''engagés pour cette épreuve' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists race_entries_quota on public.race_entries;
create trigger race_entries_quota before insert on public.race_entries
  for each row execute function public.race_entries_quota();

revoke all on function public.races_keep_club()    from public, anon, authenticated;
revoke all on function public.race_entries_club()  from public, anon, authenticated;
revoke all on function public.race_entries_quota() from public, anon, authenticated;

-- ---------- 4. Sécurité : chaque club ne voit et ne touche que ses épreuves ----------
alter table public.races        enable row level security;
alter table public.race_entries enable row level security;

drop policy if exists "épreuves lisibles par le club" on public.races;
create policy "épreuves lisibles par le club" on public.races for select using (is_member(club_id));
drop policy if exists "épreuves créées par un club organisateur" on public.races;
create policy "épreuves créées par un club organisateur" on public.races for insert
  with check (is_member(club_id) and can_organize(club_id));
drop policy if exists "épreuves modifiées par le club" on public.races;
create policy "épreuves modifiées par le club" on public.races for update
  using (is_member(club_id) and can_organize(club_id)) with check (is_member(club_id));
drop policy if exists "épreuves supprimées par le club" on public.races;
create policy "épreuves supprimées par le club" on public.races for delete using (is_member(club_id));

drop policy if exists "engagés lisibles par le club" on public.race_entries;
create policy "engagés lisibles par le club" on public.race_entries for select using (is_member(club_id));
drop policy if exists "engagés ajoutés par le club" on public.race_entries;
create policy "engagés ajoutés par le club" on public.race_entries for insert
  with check (exists (select 1 from races r where r.id = race_id and is_member(r.club_id) and can_organize(r.club_id)));
drop policy if exists "engagés modifiés par le club" on public.race_entries;
create policy "engagés modifiés par le club" on public.race_entries for update
  using (is_member(club_id) and can_organize(club_id)) with check (is_member(club_id));
drop policy if exists "engagés supprimés par le club" on public.race_entries;
create policy "engagés supprimés par le club" on public.race_entries for delete using (is_member(club_id));

revoke all on public.races, public.race_entries from anon;

-- ---------- 5. Page publique : seulement les épreuves publiées, sans les licences ----------
create or replace function public.public_race(p_slug text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', r.name, 'date', r.race_date, 'place', r.place, 'federation', r.federation,
    'circuit', r.circuit, 'info', r.info, 'starts', r.starts, 'updated', r.updated_at,
    'club', json_build_object('name', c.name, 'c1', c.color1, 'c2', c.color2, 'sponsors', c.sponsors,
                              'instagram', c.instagram, 'website', c.website),
    'entries', coalesce((select json_agg(json_build_object(
        's', e.start_id, 'bib', e.bib, 'first', e.first_name, 'last', e.last_name, 'team', e.team,
        'rank', e.rank, 'status', nullif(e.status, ''))
      order by e.start_id, e.rank nulls last, e.bib nulls last, e.last_name)
      from race_entries e where e.race_id = r.id), '[]'::json))
  from races r join clubs c on c.id = r.club_id
  where r.slug = lower(p_slug) and r.published;
$$;
revoke all on function public.public_race(text) from public;
grant execute on function public.public_race(text) to anon, authenticated;
