-- =========================================================
-- KitClub — base de données Supabase
-- À coller dans Supabase › SQL Editor › New query, puis « Run ».
-- Peut être relancé sans risque (il ne recrée que ce qui manque).
--
-- Principes de sécurité :
--   - Chaque club ne voit et ne modifie que ses propres données (RLS).
--   - Le forfait d'un club (table subscriptions) ne peut PAS être modifié
--     depuis le navigateur : seulement par le webhook Stripe (côté serveur)
--     ou par un code testeur/admin vérifié par la fonction redeem_code.
--   - La limite des 3 visuels offerts est vérifiée par la base elle-même.
-- =========================================================

create extension if not exists pgcrypto;

-- ---------- Tables ----------

-- Un club = un compte KitClub
create table if not exists public.clubs (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (char_length(name) between 1 and 120),
  color1           text not null default '#2f55d4',
  color2           text not null default '#0f1b3d',
  colors_set       boolean not null default false,
  logo_path        text,                       -- fichier dans le stockage « club-media »
  sponsors         text[] not null default '{}',
  partner_logos    text[] not null default '{}', -- chemins dans « club-media »
  visuals_created  integer not null default 0,  -- compteur, tenu par la base (voir trigger)
  created_at       timestamptz not null default now()
);

-- Qui a accès à quel club (le créateur est « admin », les bénévoles invités « membre »)
create table if not exists public.club_members (
  club_id    uuid not null references public.clubs(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       text not null default 'membre' check (role in ('admin', 'membre')),
  first_name text,
  created_at timestamptz not null default now(),
  primary key (club_id, user_id)
);

-- Invitations envoyées par e-mail, en attente d'acceptation
create table if not exists public.club_invites (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs(id) on delete cascade,
  email      text not null,
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (club_id, email)
);

-- Forfait du club. Écrit uniquement côté serveur.
create table if not exists public.subscriptions (
  club_id             uuid primary key references public.clubs(id) on delete cascade,
  plan                text not null default 'decouverte'
                      check (plan in ('decouverte', 'club', 'pro', 'organisateur', 'testeur', 'admin')),
  source              text not null default 'gratuit',  -- gratuit, stripe, code
  stripe_customer_id  text,
  stripe_subscription text,
  current_period_end  timestamptz,
  updated_at          timestamptz not null default now()
);

-- Effectif
create table if not exists public.riders (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs(id) on delete cascade,
  first_name text not null,
  last_name  text not null,
  category   text not null default 'Élite',
  created_at timestamptz not null default now()
);

-- Visuels enregistrés (le contenu de l'éditeur : modèle, textes, style, diapos, photos)
create table if not exists public.visuals (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  template   text not null,
  format     text not null default 'post' check (format in ('post', 'story', 'facebook')),
  title      text,
  content    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Photothèque (le fichier lui-même est dans le stockage « club-media »)
create table if not exists public.photos (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs(id) on delete cascade,
  kind       text not null default 'photo' check (kind in ('photo', 'logo', 'detourage')),
  path       text not null,
  width      integer,
  height     integer,
  created_at timestamptz not null default now()
);

-- Codes club testeur et administrateur. Illisibles depuis le navigateur.
create table if not exists public.access_codes (
  code      text primary key,
  plan      text not null check (plan in ('testeur', 'admin')),
  max_uses  integer,              -- null = illimité
  uses      integer not null default 0,
  active    boolean not null default true
);

create index if not exists riders_club_idx  on public.riders(club_id);
create index if not exists visuals_club_idx on public.visuals(club_id, updated_at desc);
create index if not exists photos_club_idx  on public.photos(club_id, created_at desc);

-- ---------- Fonctions utilitaires ----------

-- L'utilisateur connecté fait-il partie de ce club ?
create or replace function public.is_member(p_club uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from club_members where club_id = p_club and user_id = auth.uid());
$$;

create or replace function public.is_admin(p_club uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from club_members where club_id = p_club and user_id = auth.uid() and role = 'admin');
$$;

-- Nombre d'utilisateurs autorisés selon le forfait
create or replace function public.seat_limit(p_plan text)
returns integer language sql immutable as $$
  select case p_plan when 'decouverte' then 1 when 'admin' then 1000 else 3 end;
$$;

-- Création du compte club, appelée juste après l'inscription :
-- crée le club, en fait l'utilisateur administrateur, et ouvre le forfait Découverte.
create or replace function public.create_club(p_name text, p_first_name text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_club uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  insert into clubs (name) values (trim(p_name)) returning id into v_club;
  insert into club_members (club_id, user_id, role, first_name) values (v_club, auth.uid(), 'admin', p_first_name);
  insert into subscriptions (club_id) values (v_club);
  return v_club;
end $$;

-- Code club testeur / administrateur : vérifié ici, côté serveur.
create or replace function public.redeem_code(p_club uuid, p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare v access_codes%rowtype;
begin
  if not is_admin(p_club) then raise exception 'Réservé à l''administrateur du club'; end if;
  select * into v from access_codes where code = upper(trim(p_code)) and active for update;
  if not found or (v.max_uses is not null and v.uses >= v.max_uses) then
    raise exception 'Code inconnu ou déjà utilisé';
  end if;
  update access_codes set uses = uses + 1 where code = v.code;
  update subscriptions set plan = v.plan, source = 'code', updated_at = now() where club_id = p_club;
  return v.plan;
end $$;

-- Acceptation d'une invitation par le bénévole connecté (même e-mail que l'invitation)
create or replace function public.accept_invite(p_invite uuid, p_first_name text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v club_invites%rowtype; v_plan text; v_count integer;
begin
  select * into v from club_invites where id = p_invite;
  if not found or lower(v.email) <> lower(coalesce(auth.jwt() ->> 'email', '')) then
    raise exception 'Invitation introuvable';
  end if;
  select plan into v_plan from subscriptions where club_id = v.club_id;
  select count(*) into v_count from club_members where club_id = v.club_id;
  if v_count >= seat_limit(v_plan) then raise exception 'Le forfait du club est complet'; end if;
  insert into club_members (club_id, user_id, role, first_name) values (v.club_id, auth.uid(), 'membre', p_first_name)
    on conflict do nothing;
  delete from club_invites where id = p_invite;
  return v.club_id;
end $$;

-- ---------- Règles automatiques ----------

-- Limite des visuels offerts : vérifiée à chaque nouveau visuel
create or replace function public.check_visual_quota()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_plan text; v_used integer;
begin
  select s.plan, c.visuals_created into v_plan, v_used
    from subscriptions s join clubs c on c.id = s.club_id where s.club_id = new.club_id;
  if v_plan = 'decouverte' and v_used >= 3 then
    raise exception 'Les 3 visuels offerts sont utilisés : passe au forfait Club';
  end if;
  -- Signal interne : autorise la mise à jour du compteur (voir protect_club_counters)
  perform set_config('kitclub.counter', 'on', true);
  update clubs set visuals_created = visuals_created + 1 where id = new.club_id;
  perform set_config('kitclub.counter', 'off', true);
  new.created_by := auth.uid();
  return new;
end $$;
drop trigger if exists visuals_quota on public.visuals;
create trigger visuals_quota before insert on public.visuals
  for each row execute function public.check_visual_quota();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists visuals_touch on public.visuals;
create trigger visuals_touch before update on public.visuals
  for each row execute function public.touch_updated_at();

-- Le compteur de visuels ne peut pas être remis à zéro depuis le navigateur
create or replace function public.protect_club_counters()
returns trigger language plpgsql as $$
begin
  -- Seule la fonction de quota (signal « kitclub.counter ») peut changer le compteur
  if coalesce(current_setting('kitclub.counter', true), 'off') <> 'on' then
    new.visuals_created := old.visuals_created;
  end if;
  return new;
end $$;
drop trigger if exists clubs_protect on public.clubs;
create trigger clubs_protect before update on public.clubs
  for each row execute function public.protect_club_counters();

-- ---------- Sécurité : chaque club ne voit que ses données ----------

alter table public.clubs         enable row level security;
alter table public.club_members  enable row level security;
alter table public.club_invites  enable row level security;
alter table public.subscriptions enable row level security;
alter table public.riders        enable row level security;
alter table public.visuals       enable row level security;
alter table public.photos        enable row level security;
alter table public.access_codes  enable row level security;  -- aucune règle : illisible depuis le navigateur

drop policy if exists "club lisible par ses membres" on public.clubs;
create policy "club lisible par ses membres" on public.clubs for select using (is_member(id));
drop policy if exists "club modifiable par ses membres" on public.clubs;
create policy "club modifiable par ses membres" on public.clubs for update using (is_member(id)) with check (is_member(id));
-- (création : seulement via create_club ; suppression : non autorisée depuis le navigateur)

drop policy if exists "membres visibles par le club" on public.club_members;
create policy "membres visibles par le club" on public.club_members for select using (is_member(club_id));
drop policy if exists "admin retire un membre" on public.club_members;
create policy "admin retire un membre" on public.club_members for delete using (is_admin(club_id) and user_id <> auth.uid());

drop policy if exists "invitations du club" on public.club_invites;
create policy "invitations du club" on public.club_invites for select using (is_member(club_id) or lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
drop policy if exists "admin invite" on public.club_invites;
create policy "admin invite" on public.club_invites for insert with check (is_admin(club_id));
drop policy if exists "admin annule une invitation" on public.club_invites;
create policy "admin annule une invitation" on public.club_invites for delete using (is_admin(club_id));

-- Forfait : lecture seule pour les membres. Aucune écriture possible depuis le navigateur.
drop policy if exists "forfait lisible par le club" on public.subscriptions;
create policy "forfait lisible par le club" on public.subscriptions for select using (is_member(club_id));

drop policy if exists "effectif du club" on public.riders;
create policy "effectif du club" on public.riders for all using (is_member(club_id)) with check (is_member(club_id));

drop policy if exists "visuels du club" on public.visuals;
create policy "visuels du club" on public.visuals for all using (is_member(club_id)) with check (is_member(club_id));

drop policy if exists "photos du club" on public.photos;
create policy "photos du club" on public.photos for all using (is_member(club_id)) with check (is_member(club_id));

-- ---------- Stockage des fichiers (logos, photos) ----------
-- Dossier privé « club-media », rangé par club : club-media/<id du club>/<fichier>

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('club-media', 'club-media', false, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'])
on conflict (id) do nothing;

drop policy if exists "fichiers lisibles par le club" on storage.objects;
create policy "fichiers lisibles par le club" on storage.objects for select
  using (bucket_id = 'club-media' and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists "fichiers ajoutés par le club" on storage.objects;
create policy "fichiers ajoutés par le club" on storage.objects for insert
  with check (bucket_id = 'club-media' and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists "fichiers supprimés par le club" on storage.objects;
create policy "fichiers supprimés par le club" on storage.objects for delete
  using (bucket_id = 'club-media' and public.is_member(((storage.foldername(name))[1])::uuid));

-- ---------- Droits d'appel des fonctions ----------
revoke all on function public.create_club(text, text)      from public, anon;
revoke all on function public.redeem_code(uuid, text)      from public, anon;
revoke all on function public.accept_invite(uuid, text)    from public, anon;
grant execute on function public.create_club(text, text)   to authenticated;
grant execute on function public.redeem_code(uuid, text)   to authenticated;
grant execute on function public.accept_invite(uuid, text) to authenticated;

-- ---------- Suppression du compte (droit à l'effacement, RGPD) ----------
-- L'administrateur supprime tout son club (les données suivent en cascade) ; un bénévole supprime seulement son compte.
-- Les fichiers du stockage sont effacés par l'appli juste avant (voir cloud.js › deleteAccount).
create or replace function public.delete_account()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  delete from clubs where id in (select club_id from club_members where user_id = auth.uid() and role = 'admin');
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;

-- ---------- Codes de départ ----------
-- Remplace par tes propres codes AVANT de lancer (et ne les mets plus jamais dans config.js).
-- insert into public.access_codes (code, plan, max_uses) values ('TON-CODE-TESTEUR', 'testeur', 30);
-- insert into public.access_codes (code, plan, max_uses) values ('TON-CODE-ADMIN', 'admin', 1);
