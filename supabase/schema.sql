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

-- ---------- Mon compte : changer son prénom ----------
-- Pas de droit UPDATE sur club_members (sinon un bénévole pourrait se passer administrateur) :
-- cette fonction ne touche qu'au prénom de la personne connectée.
create or replace function public.set_my_name(p_first_name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  update club_members set first_name = nullif(left(trim(p_first_name), 60), '') where user_id = auth.uid();
end $$;
revoke all on function public.set_my_name(text) from public, anon;
grant execute on function public.set_my_name(text) to authenticated;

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

-- =========================================================
-- Renforcement de la sécurité (repris de maj-2026-12-03-securite.sql)
-- =========================================================
-- ---------- 1. Un seul club par compte ----------
create or replace function public.create_club(p_name text, p_first_name text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_club uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if exists (select 1 from club_members where user_id = auth.uid()) then
    raise exception 'Ce compte a déjà un club';
  end if;
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 120 then raise exception 'Nom du club invalide'; end if;
  insert into clubs (name) values (trim(p_name)) returning id into v_club;
  insert into club_members (club_id, user_id, role, first_name) values (v_club, auth.uid(), 'admin', left(p_first_name, 60));
  insert into subscriptions (club_id) values (v_club);
  return v_club;
end $$;

-- Accepter une invitation : un compte ne rejoint qu'un club
create or replace function public.accept_invite(p_invite uuid, p_first_name text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v club_invites%rowtype; v_plan text; v_count integer;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into v from club_invites where id = p_invite;
  if not found or lower(v.email) <> lower(coalesce(auth.jwt() ->> 'email', '')) then
    raise exception 'Invitation introuvable';
  end if;
  if exists (select 1 from club_members where user_id = auth.uid() and club_id <> v.club_id) then
    raise exception 'Ce compte fait déjà partie d''un autre club';
  end if;
  select plan into v_plan from subscriptions where club_id = v.club_id;
  select count(*) into v_count from club_members where club_id = v.club_id;
  if v_count >= seat_limit(v_plan) then raise exception 'Le forfait du club est complet'; end if;
  insert into club_members (club_id, user_id, role, first_name) values (v.club_id, auth.uid(), 'membre', left(p_first_name, 60))
    on conflict do nothing;
  delete from club_invites where id = p_invite;
  return v.club_id;
end $$;

-- ---------- 2. Limites de taille ----------
-- (« not valid » : les données déjà présentes ne sont pas revérifiées, seules les nouvelles le sont)
do $$
begin
  -- Club
  alter table public.clubs drop constraint if exists clubs_color1_fmt;
  alter table public.clubs add constraint clubs_color1_fmt check (color1 ~ '^#[0-9a-fA-F]{6}$') not valid;
  alter table public.clubs drop constraint if exists clubs_color2_fmt;
  alter table public.clubs add constraint clubs_color2_fmt check (color2 ~ '^#[0-9a-fA-F]{6}$') not valid;
  alter table public.clubs drop constraint if exists clubs_sponsors_size;
  alter table public.clubs add constraint clubs_sponsors_size check (cardinality(sponsors) <= 40 and char_length(array_to_string(sponsors, '')) <= 3000) not valid;
  alter table public.clubs drop constraint if exists clubs_partner_logos_size;
  alter table public.clubs add constraint clubs_partner_logos_size check (cardinality(partner_logos) <= 40) not valid;
  alter table public.clubs drop constraint if exists clubs_logo_path_own;
  alter table public.clubs add constraint clubs_logo_path_own check (logo_path is null or (logo_path like id::text || '/%' and char_length(logo_path) <= 200)) not valid;
  -- Membres
  alter table public.club_members drop constraint if exists club_members_first_name_len;
  alter table public.club_members add constraint club_members_first_name_len check (first_name is null or char_length(first_name) <= 60) not valid;
  -- Invitations
  alter table public.club_invites drop constraint if exists club_invites_email_fmt;
  alter table public.club_invites add constraint club_invites_email_fmt check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') not valid;
  -- Coureurs
  alter table public.riders drop constraint if exists riders_len;
  alter table public.riders add constraint riders_len check (char_length(first_name) <= 60 and char_length(last_name) <= 60 and char_length(category) <= 40) not valid;
  -- Visuels : 300 Ko de texte au maximum par visuel (un visuel normal en fait quelques Ko)
  alter table public.visuals drop constraint if exists visuals_len;
  alter table public.visuals add constraint visuals_len check (char_length(template) <= 40 and (title is null or char_length(title) <= 200) and pg_column_size(content) <= 300000) not valid;
  -- Photos : le fichier est forcément dans le dossier du club
  alter table public.photos drop constraint if exists photos_path_own;
  alter table public.photos add constraint photos_path_own check (path like club_id::text || '/%' and char_length(path) <= 200) not valid;
end $$;

-- ---------- 3. Quotas par club ----------
-- Payant = tout sauf Découverte
create or replace function public.is_paid(p_club uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select plan <> 'decouverte' from subscriptions where club_id = p_club), false);
$$;

create or replace function public.check_club_quota()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_n integer; v_max integer;
begin
  if tg_table_name = 'riders' then
    select count(*) into v_n from riders where club_id = new.club_id;
    v_max := 500;
    if v_n >= v_max then raise exception 'Limite atteinte : % coureurs au maximum', v_max; end if;
  elsif tg_table_name = 'club_invites' then
    select count(*) into v_n from club_invites where club_id = new.club_id;
    v_max := 20;
    if v_n >= v_max then raise exception 'Trop d''invitations en attente'; end if;
  elsif tg_table_name = 'photos' then
    select count(*) into v_n from photos where club_id = new.club_id;
    v_max := case when is_paid(new.club_id) then 3000 else 60 end;
    if v_n >= v_max then raise exception 'Photothèque pleine : % photos au maximum avec ce forfait', v_max; end if;
  elsif tg_table_name = 'visuals' then
    select count(*) into v_n from visuals where club_id = new.club_id;
    v_max := 5000;
    if v_n >= v_max then raise exception 'Limite atteinte : % visuels enregistrés au maximum', v_max; end if;
  end if;
  return new;
end $$;

drop trigger if exists riders_quota on public.riders;
create trigger riders_quota before insert on public.riders for each row execute function public.check_club_quota();
drop trigger if exists invites_quota on public.club_invites;
create trigger invites_quota before insert on public.club_invites for each row execute function public.check_club_quota();
drop trigger if exists photos_quota on public.photos;
create trigger photos_quota before insert on public.photos for each row execute function public.check_club_quota();
drop trigger if exists visuals_count_quota on public.visuals;
create trigger visuals_count_quota before insert on public.visuals for each row execute function public.check_club_quota();

-- ---------- 4. Stockage : dossier du club + quota de fichiers ----------
-- Nombre de fichiers déjà rangés dans le dossier du club
create or replace function public.club_file_room(p_club text)
returns boolean language sql stable security definer set search_path = public, storage as $$
  select (select count(*) from storage.objects where bucket_id = 'club-media' and name like p_club || '/%')
         < case when public.is_paid(p_club::uuid) then 7000 else 150 end;
$$;
revoke all on function public.club_file_room(text) from public, anon;
grant execute on function public.club_file_room(text) to authenticated;

drop policy if exists "fichiers ajoutés par le club" on storage.objects;
create policy "fichiers ajoutés par le club" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'club-media'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and array_length(storage.foldername(name), 1) = 1
    and public.is_member(((storage.foldername(name))[1])::uuid)
    and public.club_file_room((storage.foldername(name))[1])
  );

-- Lecture et suppression : réservées aux connectés membres du club
drop policy if exists "fichiers lisibles par le club" on storage.objects;
create policy "fichiers lisibles par le club" on storage.objects for select to authenticated
  using (bucket_id = 'club-media' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$' and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists "fichiers supprimés par le club" on storage.objects;
create policy "fichiers supprimés par le club" on storage.objects for delete to authenticated
  using (bucket_id = 'club-media' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$' and public.is_member(((storage.foldername(name))[1])::uuid));

-- ---------- 5. Fichiers : 5 Mo maximum, images seulement (PNG, JPEG, WebP) ----------
update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'],  -- plus de SVG : l'appli les convertit en PNG
       public = false
 where id = 'club-media';

-- ---------- 6. Les fonctions internes ne sont pas appelables par les visiteurs non connectés ----------
revoke all on function public.is_paid(uuid)        from public, anon;
grant execute on function public.is_paid(uuid)     to authenticated;
-- Chemin de recherche figé (recommandé par le conseiller de sécurité de Supabase)
alter function public.touch_updated_at()      set search_path = public;
alter function public.protect_club_counters() set search_path = public;
alter function public.seat_limit(text)        set search_path = public;
revoke all on function public.create_club(text, text)   from public, anon;
revoke all on function public.accept_invite(uuid, text) from public, anon;
grant execute on function public.create_club(text, text)   to authenticated;
grant execute on function public.accept_invite(uuid, text) to authenticated;

-- ---------- 7. Les visiteurs non connectés ne touchent à rien ----------
revoke all on public.clubs, public.club_members, public.club_invites, public.subscriptions,
              public.riders, public.visuals, public.photos, public.access_codes from anon;
revoke all on public.access_codes from authenticated;

-- =========================================================
-- Droits des fonctions (repris de maj-2026-12-03-securite-2.sql)
-- =========================================================
-- 1. Aucune fonction n'est appelable sans être connecté
revoke execute on function public.is_member(uuid)               from public, anon;
revoke execute on function public.is_admin(uuid)                from public, anon;
revoke execute on function public.is_paid(uuid)                 from public, anon;
revoke execute on function public.club_file_room(text)          from public, anon;
revoke execute on function public.seat_limit(text)              from public, anon;
revoke execute on function public.create_club(text, text)       from public, anon;
revoke execute on function public.accept_invite(uuid, text)     from public, anon;
revoke execute on function public.redeem_code(uuid, text)       from public, anon;
revoke execute on function public.delete_account()              from public, anon;

-- 2. Les fonctions automatiques (déclencheurs) ne sont appelables par personne directement.
--    Elles continuent de s'exécuter normalement à chaque ajout ou modification.
revoke execute on function public.check_club_quota()      from public, anon, authenticated;
revoke execute on function public.check_visual_quota()    from public, anon, authenticated;
revoke execute on function public.touch_updated_at()      from public, anon, authenticated;
revoke execute on function public.protect_club_counters() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_proc where proname = 'rls_auto_enable' and pronamespace = 'public'::regnamespace) then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end $$;

-- 3. Les comptes connectés gardent ce dont l'appli a besoin
grant execute on function public.is_member(uuid)           to authenticated;
grant execute on function public.is_admin(uuid)            to authenticated;
grant execute on function public.is_paid(uuid)             to authenticated;
grant execute on function public.club_file_room(text)      to authenticated;
grant execute on function public.seat_limit(text)          to authenticated;
grant execute on function public.create_club(text, text)   to authenticated;
grant execute on function public.accept_invite(uuid, text) to authenticated;
grant execute on function public.redeem_code(uuid, text)   to authenticated;
grant execute on function public.delete_account()          to authenticated;

-- 4. Les prochaines fonctions créées ne seront plus ouvertes à tous par défaut
alter default privileges in schema public revoke execute on functions from public, anon;

-- ============================================================
-- Liste d'attente de la page d'accueil (« Me prévenir au lancement »)
-- Le site peut seulement AJOUTER une adresse : impossible de lire, modifier ou supprimer la liste depuis le navigateur.
-- Pour la consulter : Table Editor › waitlist.
-- ============================================================
create table if not exists public.waitlist (
  id         uuid primary key default gen_random_uuid(),
  email      text not null check (char_length(email) between 6 and 254 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]{2,}$'),
  club       text check (club is null or char_length(club) <= 120),
  created_at timestamptz not null default now()
);
create unique index if not exists waitlist_email_unique on public.waitlist (lower(email));
alter table public.waitlist enable row level security;
revoke all on public.waitlist from anon, authenticated;
grant insert (email, club) on public.waitlist to anon, authenticated;
drop policy if exists "waitlist_insert" on public.waitlist;
create policy "waitlist_insert" on public.waitlist for insert to anon, authenticated
  with check (char_length(email) <= 254 and (club is null or char_length(club) <= 120));

-- ============================================================
-- Style mémorisé du club (palette, police, filtre… choisis dans l'éditeur), partagé par ses membres
-- ============================================================
alter table public.clubs add column if not exists style jsonb
  check (style is null or (jsonb_typeof(style) = 'object' and pg_column_size(style) < 4000));

-- ============================================================
-- Renforcement audit sécurité 2026-12-04
-- Problème : la waitlist acceptait l'insertion directe par « anon », ce qui
-- permettait d'ÉNUMÉRER les adresses inscrites (201 = nouvelle, 409 = déjà là).
-- Correctif : on ferme l'insertion directe et on passe par une fonction qui,
-- en cas de doublon, répond « ok » sans rien révéler (ON CONFLICT DO NOTHING).
-- ============================================================
-- 1. Plus d'insertion directe depuis le navigateur
revoke insert on public.waitlist from anon, authenticated;
drop policy if exists "waitlist_insert" on public.waitlist;

-- 2. Inscription via une fonction serveur, sans fuite d'énumération
create or replace function public.join_waitlist(p_email text, p_club text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_email text := lower(trim(coalesce(p_email, '')));
begin
  if char_length(v_email) not between 6 and 254
     or v_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]{2,}$' then
    raise exception 'E-mail invalide';
  end if;
  insert into public.waitlist (email, club)
  values (v_email, nullif(left(trim(coalesce(p_club, '')), 120), ''))
  on conflict (lower(email)) do nothing;  -- doublon : succès silencieux, aucune fuite
end $$;
revoke all on function public.join_waitlist(text, text) from public;
grant execute on function public.join_waitlist(text, text) to anon, authenticated;

-- 3. Nettoyage de la sonde laissée par l'audit
delete from public.waitlist where email = 'probe-enum@exemple-test.fr';

-- ============================================================
-- Renforcement sécurité 2026-12-07 (vérification des 14 points)
-- À lancer une fois dans Supabase › SQL Editor (peut être relancé sans risque).
-- ============================================================

-- 1. Codes testeur / admin : 5 essais ratés par heure et par compte, au maximum.
--    Avant, on pouvait tenter des milliers de codes à la suite.
--    Un code raté RENVOIE « invalide » au lieu de lever une erreur, sinon
--    l'essai noté serait annulé avec l'erreur.
create table if not exists public.code_attempts (
  user_id uuid not null,
  at      timestamptz not null default now()
);
create index if not exists code_attempts_user_idx on public.code_attempts (user_id, at desc);
alter table public.code_attempts enable row level security;
revoke all on public.code_attempts from public, anon, authenticated;

create or replace function public.redeem_code(p_club uuid, p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare v access_codes%rowtype; v_n integer;
begin
  if not is_admin(p_club) then raise exception 'Réservé à l''administrateur du club'; end if;
  select count(*) into v_n from code_attempts where user_id = auth.uid() and at > now() - interval '1 hour';
  if v_n >= 5 then return 'trop'; end if;
  select * into v from access_codes
   where code = upper(trim(left(coalesce(p_code, ''), 40))) and active for update;
  if not found or (v.max_uses is not null and v.uses >= v.max_uses) then
    insert into code_attempts (user_id) values (auth.uid());
    delete from code_attempts where at < now() - interval '1 day';
    return 'invalide';
  end if;
  update access_codes set uses = uses + 1 where code = v.code;
  update subscriptions set plan = v.plan, source = 'code', updated_at = now() where club_id = p_club;
  return v.plan;
end $$;
revoke all on function public.redeem_code(uuid, text) from public, anon;
grant execute on function public.redeem_code(uuid, text) to authenticated;

-- 2. Forfait Organisateur (paiement unique) : il expire à la date posée par le
--    webhook Stripe (90 jours après le paiement). Toutes les heures, les forfaits
--    Organisateur expirés repassent en Découverte.
create extension if not exists pg_cron;
select cron.unschedule('fin-organisateur') where exists (select 1 from cron.job where jobname = 'fin-organisateur');
select cron.schedule('fin-organisateur', '7 * * * *', $job$
  update public.subscriptions
     set plan = 'decouverte', source = 'gratuit', current_period_end = null, updated_at = now()
   where plan = 'organisateur' and current_period_end is not null and current_period_end < now();
$job$);

-- =========================================================
-- Fin d'engagement automatique (2026-12-07)
-- =========================================================
-- Formule « engagement 12 mois » : le webhook Stripe pose la date de fin
-- d'engagement au paiement (lien Stripe avec la métadonnée engagement = 12).
-- Avant cette date, une résiliation demandée dans Stripe est repoussée à la
-- date de fin d'engagement. Après, l'abonnement est résiliable à tout moment.
-- La colonne est lisible par les membres du club (page Abonnement), écrite
-- uniquement côté serveur, comme le reste de la table.
alter table public.subscriptions add column if not exists engagement_end timestamptz;

-- =========================================================
-- Photo des coureurs (2026-12-07) : portrait choisi dans la médiathèque du club
-- =========================================================
alter table public.riders add column if not exists photo_id uuid references public.photos(id) on delete set null;

-- =========================================================
-- Pilotage (2026-12-07) : tableau de bord du patron (pilotage.html)
-- =========================================================
-- 1. Qui a le droit de voir les chiffres. Table illisible depuis le navigateur.
--    Pour t'y ajouter (une seule fois), remplace l'adresse et lance :
--      insert into public.site_owners (user_id)
--      select id from auth.users where email = 'TON_ADRESSE_EMAIL' on conflict do nothing;
create table if not exists public.site_owners (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.site_owners enable row level security;
revoke all on public.site_owners from anon, authenticated;

-- 2. Compteur de visites, sans cookie ni adresse IP : la page vue, d'où vient
--    le visiteur (Google, Instagram…) et s'il arrive de l'extérieur (= une visite).
create table if not exists public.page_views (
  id     bigint generated always as identity primary key,
  at     timestamptz not null default now(),
  path   text not null check (char_length(path) <= 80),
  source text not null check (source in ('direct', 'google', 'instagram', 'facebook', 'mail', 'autre', 'interne')),
  entry  boolean not null default false
);
create index if not exists page_views_at on public.page_views (at);
alter table public.page_views enable row level security;
revoke all on public.page_views from anon, authenticated;

-- Le navigateur n'écrit qu'à travers cette fonction (contrôles + 300 vues par minute au plus)
create or replace function public.track_view(p_path text, p_source text, p_entry boolean)
returns void language sql security definer set search_path = public as $$
  insert into page_views (path, source, entry)
  select left(p_path, 80),
         case when p_source in ('direct', 'google', 'instagram', 'facebook', 'mail', 'autre', 'interne') then p_source else 'autre' end,
         coalesce(p_entry, false)
   where p_path ~ '^/[A-Za-z0-9._/-]{0,79}$'
     and (select count(*) from page_views where at > now() - interval '1 minute') < 300;
$$;
revoke all on function public.track_view(text, text, boolean) from public;
grant execute on function public.track_view(text, text, boolean) to anon, authenticated;

-- 3. Journal des paiements, écrit uniquement par le webhook Stripe
create table if not exists public.billing_events (
  id                  text primary key,          -- identifiant de l'événement Stripe
  at                  timestamptz not null default now(),
  kind                text not null check (kind in ('payment', 'failed', 'cancel', 'refund')),
  amount_cents        integer not null default 0,
  fee_cents           integer,
  plan                text,
  stripe_customer     text,
  stripe_subscription text
);
create index if not exists billing_events_at on public.billing_events (at);
alter table public.billing_events enable row level security;
revoke all on public.billing_events from anon, authenticated;

-- Valeur mensuelle de chaque abonnement (un annuel compte pour 1/12), posée par le webhook
alter table public.subscriptions add column if not exists mrr_cents integer;
alter table public.subscriptions add column if not exists formula text;

-- 4. Photo du jour (revenu mensuel et clubs payants), pour tracer la courbe
create table if not exists public.daily_stats (
  day        date primary key,
  mrr_cents  integer not null,
  paying     integer not null
);
alter table public.daily_stats enable row level security;
revoke all on public.daily_stats from anon, authenticated;

create or replace function public.snap_daily_stats()
returns void language sql security definer set search_path = public as $$
  insert into daily_stats (day, mrr_cents, paying)
  select (now() at time zone 'Europe/Paris')::date,
         coalesce(sum(mrr_cents) filter (where plan in ('club', 'pro')), 0),
         count(*) filter (where plan in ('club', 'pro', 'organisateur') and source = 'stripe')
    from subscriptions where source = 'stripe'
  on conflict (day) do update set mrr_cents = excluded.mrr_cents, paying = excluded.paying;
$$;
revoke all on function public.snap_daily_stats() from public, anon, authenticated;

-- Toutes les heures : photo du jour. Chaque nuit : on oublie les vues de plus de 13 mois.
select cron.unschedule('pilotage-photo') where exists (select 1 from cron.job where jobname = 'pilotage-photo');
select cron.schedule('pilotage-photo', '55 * * * *', $job$ select public.snap_daily_stats(); $job$);
select cron.unschedule('pilotage-menage') where exists (select 1 from cron.job where jobname = 'pilotage-menage');
select cron.schedule('pilotage-menage', '20 3 * * *', $job$ delete from public.page_views where at < now() - interval '13 months'; $job$);

-- 5. Tous les chiffres d'un coup, uniquement pour les comptes de site_owners
create or replace function public.admin_stats(p_days integer default 30)
returns jsonb language plpgsql security definer set search_path = public, auth, storage as $$
declare
  d      integer := least(greatest(coalesce(p_days, 30), 1), 400);
  t0     date := (now() at time zone 'Europe/Paris')::date - (d - 1);
  since  timestamptz := (t0::timestamp at time zone 'Europe/Paris');
  prev   timestamptz := since - make_interval(days => d);
  r      jsonb;
begin
  if not exists (select 1 from site_owners where user_id = auth.uid()) then
    raise exception 'Accès réservé' using errcode = '42501';
  end if;
  perform snap_daily_stats();

  with days as (select generate_series(t0, t0 + d - 1, interval '1 day')::date as day),
  paid as (select club_id, plan, mrr_cents, formula from subscriptions where source = 'stripe' and plan in ('club', 'pro', 'organisateur')),
  pay as (select b.*, (b.at at time zone 'Europe/Paris')::date as day,
                 coalesce(s.club_id, s2.club_id) as club_id
            from billing_events b
            left join subscriptions s on s.stripe_subscription = b.stripe_subscription and b.stripe_subscription is not null
            left join lateral (select club_id from subscriptions x where x.stripe_customer_id = b.stripe_customer limit 1) s2 on b.stripe_subscription is null),
  cohort as (select u.id, u.email_confirmed_at, m.club_id from auth.users u
               left join club_members m on m.user_id = u.id
              where u.created_at >= since)
  select jsonb_build_object(
    'days', d,
    'kpi', jsonb_build_object(
      'mrr', coalesce((select sum(mrr_cents) from paid where plan in ('club', 'pro')), 0),
      'mrr_prev', (select mrr_cents from daily_stats where day <= t0 - 1 order by day desc limit 1),
      'cash', coalesce((select sum(amount_cents - coalesce(fee_cents, 0)) from billing_events where kind in ('payment', 'refund') and at >= since), 0),
      'cash_prev', coalesce((select sum(amount_cents - coalesce(fee_cents, 0)) from billing_events where kind in ('payment', 'refund') and at >= prev and at < since), 0),
      'fees', coalesce((select sum(fee_cents) from billing_events where at >= since), 0),
      'paying', (select count(*) from paid),
      'paying_new', (select count(*) from billing_events n where n.kind = 'payment' and n.at >= since and n.stripe_subscription is not null
                       and not exists (select 1 from billing_events o where o.stripe_subscription = n.stripe_subscription and o.kind = 'payment' and o.at < n.at)),
      'cancels', (select count(*) from billing_events where kind = 'cancel' and at >= since),
      'free', (select count(*) from subscriptions where plan = 'decouverte'),
      'visits', (select count(*) from page_views where entry and at >= since),
      'visits_prev', (select count(*) from page_views where entry and at >= prev and at < since),
      'views', (select count(*) from page_views where at >= since and source <> 'interne'),
      'today_cash', coalesce((select sum(amount_cents - coalesce(fee_cents, 0)) from billing_events where kind in ('payment', 'refund') and at >= date_trunc('day', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris'), 0),
      'today_clubs', (select count(*) from clubs where created_at >= date_trunc('day', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris'),
      'today_visuals', (select count(*) from visuals where created_at >= date_trunc('day', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris'),
      'today_visits', (select count(*) from page_views where entry and at >= date_trunc('day', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris'),
      'failed_open', (select count(*) from billing_events f where kind = 'failed' and at > now() - interval '14 days'
                        and not exists (select 1 from billing_events p where p.kind = 'payment' and p.at > f.at and p.stripe_customer = f.stripe_customer))
    ),
    'series', (select jsonb_agg(jsonb_build_object(
        'day', days.day,
        'mrr', coalesce((select mrr_cents from daily_stats ds where ds.day <= days.day order by ds.day desc limit 1), 0),
        'paying', coalesce((select paying from daily_stats ds where ds.day <= days.day order by ds.day desc limit 1), 0),
        'cash', coalesce((select sum(amount_cents - coalesce(fee_cents, 0)) from pay where pay.day = days.day and kind in ('payment', 'refund')), 0),
        'visits', (select count(*) from page_views where entry and (at at time zone 'Europe/Paris')::date = days.day)
      ) order by days.day) from days),
    'by_plan', (select coalesce(jsonb_agg(x), '[]') from (
        select coalesce(p.plan, s.plan, '?') as plan, count(distinct coalesce(p.stripe_subscription, p.id)) as n, sum(p.amount_cents - coalesce(p.fee_cents, 0)) as cents
          from pay p left join subscriptions s on s.club_id = p.club_id
         where p.kind = 'payment' and p.at >= since group by 1 order by 3 desc) x),
    'funnel', jsonb_build_object(
      'visits', (select count(*) from page_views where entry and at >= since),
      'accounts', (select count(distinct id) from cohort),
      'confirmed', (select count(distinct id) from cohort where email_confirmed_at is not null),
      'first_visual', (select count(distinct c.id) from cohort c join clubs k on k.id = c.club_id where k.visuals_created > 0),
      'paying', (select count(distinct c.id) from cohort c join subscriptions s on s.club_id = c.club_id where s.source = 'stripe' and s.plan in ('club', 'pro', 'organisateur'))),
    'sources', (select coalesce(jsonb_agg(x), '[]') from (
        select source, count(*) as n from page_views where entry and at >= since group by 1 order by 2 desc) x),
    'pages', (select coalesce(jsonb_agg(x), '[]') from (
        select path, count(*) as n from page_views where at >= since group by 1 order by 2 desc limit 6) x),
    'templates', (select coalesce(jsonb_agg(x), '[]') from (
        select template, count(*) as n from visuals where created_at >= since group by 1 order by 2 desc limit 3) x),
    'feed', (select coalesce(jsonb_agg(x order by x.at desc), '[]') from (
        (select 'club' as kind, created_at as at, name as who, null::integer as cents, null::text as plan, 1 as n from clubs order by created_at desc limit 12)
        union all
        (select p.kind, p.at, k.name, p.amount_cents, p.plan, 1 from pay p left join clubs k on k.id = p.club_id order by p.at desc limit 12)
        union all
        (select 'visuals', max(v.created_at), k.name, null, null, count(*)::integer from visuals v join clubs k on k.id = v.club_id
          where v.created_at > now() - interval '30 days' group by k.name, (v.created_at at time zone 'Europe/Paris')::date order by 2 desc limit 12)
        union all
        (select 'waitlist', max(created_at), null, null, null, count(*)::integer from waitlist
          where created_at > now() - interval '30 days' group by (created_at at time zone 'Europe/Paris')::date order by 2 desc limit 6)
        order by at desc limit 12) x),
    'todo', jsonb_build_object(
      'failed', (select coalesce(jsonb_agg(x), '[]') from (
          select f.at, k.name, f.amount_cents as cents from pay f left join clubs k on k.id = f.club_id
           where f.kind = 'failed' and f.at > now() - interval '14 days'
             and not exists (select 1 from billing_events p where p.kind = 'payment' and p.at > f.at and p.stripe_customer = f.stripe_customer)
           order by f.at desc limit 5) x),
      'engagements', (select coalesce(jsonb_agg(x), '[]') from (
          select k.name, s.engagement_end as at from subscriptions s join clubs k on k.id = s.club_id
           where s.engagement_end between now() and now() + interval '45 days' order by s.engagement_end limit 5) x),
      'to_convert', (select coalesce(jsonb_agg(x), '[]') from (
          select k.name, k.visuals_created as n, k.created_at as at from clubs k join subscriptions s on s.club_id = k.id
           where s.plan = 'decouverte' and k.visuals_created >= 3 order by k.created_at desc limit 5) x)),
    'health', jsonb_build_object(
      'db_bytes', pg_database_size(current_database()),
      'storage_bytes', coalesce((select sum((metadata->>'size')::bigint) from storage.objects), 0),
      'last_stripe', (select max(at) from billing_events),
      'users', (select count(*) from auth.users),
      'waitlist', (select count(*) from waitlist))
  ) into r;
  return r;
end;
$$;
revoke all on function public.admin_stats(integer) from public, anon;
grant execute on function public.admin_stats(integer) to authenticated;

-- Affiche le lien « Pilotage » dans le tableau de bord, seulement pour le patron
create or replace function public.is_site_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from site_owners where user_id = auth.uid());
$$;
revoke all on function public.is_site_owner() from public, anon;
grant execute on function public.is_site_owner() to authenticated;

-- ---------- Résiliation programmée (10 décembre 2026) ----------
-- Date de fin d'un abonnement résilié depuis le portail Stripe, écrite par le webhook.
alter table public.subscriptions add column if not exists cancel_at timestamptz;

-- =========================================================
-- Mise à jour équipe du 10 décembre 2026 (copie de maj-2026-12-10-equipe.sql)
-- =========================================================

-- 1. L'auteur d'un visuel est noté automatiquement
alter table public.visuals alter column created_by set default auth.uid();

-- 2. Un bénévole ne supprime que SES visuels ; l'administrateur peut tout supprimer
drop policy if exists "visuels du club" on public.visuals;
drop policy if exists "visuels lus par le club" on public.visuals;
drop policy if exists "visuels ajoutés par le club" on public.visuals;
drop policy if exists "visuels modifiés par le club" on public.visuals;
drop policy if exists "visuels supprimés par l'auteur ou l'admin" on public.visuals;
create policy "visuels lus par le club" on public.visuals for select using (is_member(club_id));
create policy "visuels ajoutés par le club" on public.visuals for insert
  with check (is_member(club_id) and (created_by is null or created_by = auth.uid()));
create policy "visuels modifiés par le club" on public.visuals for update using (is_member(club_id)) with check (is_member(club_id));
create policy "visuels supprimés par l'auteur ou l'admin" on public.visuals for delete
  using (is_admin(club_id) or created_by = auth.uid());

-- 3. Transmettre le rôle d'administrateur à un bénévole du club (l'ancien admin devient bénévole)
create or replace function public.transfer_admin(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_club uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select club_id into v_club from club_members where user_id = auth.uid() and role = 'admin';
  if v_club is null then raise exception 'Seul l''administrateur peut transmettre son rôle'; end if;
  if p_user = auth.uid() or not exists (select 1 from club_members where club_id = v_club and user_id = p_user) then
    raise exception 'Ce bénévole ne fait pas partie du club';
  end if;
  update club_members set role = 'admin' where club_id = v_club and user_id = p_user;
  update club_members set role = 'membre' where club_id = v_club and user_id = auth.uid();
end $$;
revoke all on function public.transfer_admin(uuid) from public, anon;
grant execute on function public.transfer_admin(uuid) to authenticated;

-- 4. Un administrateur qui a encore des bénévoles doit d'abord transmettre son rôle :
--    sa suppression n'efface plus le club et le travail des autres
create or replace function public.delete_account()
returns void language plpgsql security definer set search_path = public as $$
declare v_club uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select club_id into v_club from club_members where user_id = auth.uid() and role = 'admin';
  if v_club is not null and exists (select 1 from club_members where club_id = v_club and user_id <> auth.uid()) then
    raise exception 'Nomme un autre administrateur avant de supprimer ton compte';
  end if;
  if v_club is not null then delete from clubs where id = v_club; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;

-- Club Pro : 10 utilisateurs (10 décembre 2026)
create or replace function public.seat_limit(p_plan text)
returns integer language sql immutable set search_path = public as $$
  select case p_plan when 'decouverte' then 1 when 'pro' then 10 when 'admin' then 1000 else 3 end;
$$;

-- =========================================================
-- Suppressions réservées (copie de maj-2026-12-10-suppressions.sql)
-- =========================================================

-- Effectif
drop policy if exists "effectif du club" on public.riders;
drop policy if exists "effectif lu par le club" on public.riders;
drop policy if exists "effectif complété par le club" on public.riders;
drop policy if exists "effectif modifié par le club" on public.riders;
drop policy if exists "effectif supprimé par l'admin" on public.riders;
create policy "effectif lu par le club" on public.riders for select using (is_member(club_id));
create policy "effectif complété par le club" on public.riders for insert with check (is_member(club_id));
create policy "effectif modifié par le club" on public.riders for update using (is_member(club_id)) with check (is_member(club_id));
create policy "effectif supprimé par l'admin" on public.riders for delete using (is_admin(club_id));

-- Photos et logos (fiches)
drop policy if exists "photos du club" on public.photos;
drop policy if exists "photos lues par le club" on public.photos;
drop policy if exists "photos ajoutées par le club" on public.photos;
drop policy if exists "photos modifiées par le club" on public.photos;
drop policy if exists "photos supprimées par l'admin" on public.photos;
create policy "photos lues par le club" on public.photos for select using (is_member(club_id));
create policy "photos ajoutées par le club" on public.photos for insert with check (is_member(club_id));
create policy "photos modifiées par le club" on public.photos for update using (is_member(club_id)) with check (is_member(club_id));
create policy "photos supprimées par l'admin" on public.photos for delete using (is_admin(club_id));

-- Fichiers : l'administrateur, ou la personne qui a envoyé le fichier (remplacement du logo, etc.)
drop policy if exists "fichiers supprimés par le club" on storage.objects;
create policy "fichiers supprimés par le club" on storage.objects for delete to authenticated
  using (
    bucket_id = 'club-media'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and public.is_member(((storage.foldername(name))[1])::uuid)
    and (public.is_admin(((storage.foldername(name))[1])::uuid) or owner_id = (select auth.uid())::text)
  );

-- =========================================================
-- Corrections du 2e jury (10 décembre 2026)
-- =========================================================

-- 1. Visuels : personne ne peut changer l'auteur ni le club d'un visuel en le modifiant
--    (sinon un bénévole pourrait se déclarer auteur puis supprimer le visuel d'un autre)
create or replace function public.visuals_keep_owner()
returns trigger language plpgsql set search_path = public as $$
begin
  new.created_by := old.created_by;
  new.club_id := old.club_id;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists visuals_keep_owner on public.visuals;
create trigger visuals_keep_owner before update on public.visuals
  for each row execute function public.visuals_keep_owner();

-- 2. Effectif : un coureur garde toujours un nom, et ne change pas de club
alter table public.riders drop constraint if exists riders_last_name_set;
alter table public.riders add constraint riders_last_name_set check (char_length(btrim(last_name)) > 0) not valid;
create or replace function public.riders_keep_club()
returns trigger language plpgsql set search_path = public as $$
begin
  new.club_id := old.club_id;
  return new;
end $$;
drop trigger if exists riders_keep_club on public.riders;
create trigger riders_keep_club before update on public.riders
  for each row execute function public.riders_keep_club();

-- 3. Invitation reçue par quelqu'un qui a déjà son propre club Découverte
-- 3a. Y a-t-il une invitation pour mon adresse, venant d'un autre club ? (nom du club seulement)
create or replace function public.pending_invite()
returns table (id uuid, club text) language sql stable security definer set search_path = public as $$
  select i.id, c.name from club_invites i join clubs c on c.id = i.club_id
  where lower(i.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    and not exists (select 1 from club_members m where m.user_id = auth.uid() and m.club_id = i.club_id)
  order by i.created_at desc limit 1;
$$;
revoke all on function public.pending_invite() from public, anon;
grant execute on function public.pending_invite() to authenticated;

-- 3b. Rejoindre ce club : mon club actuel (seul, gratuit) est supprimé
create or replace function public.switch_to_invite(p_invite uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v club_invites%rowtype; v_old uuid; v_plan text; v_count integer;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into v from club_invites where id = p_invite;
  if not found or lower(v.email) <> lower(coalesce(auth.jwt() ->> 'email', '')) then
    raise exception 'Invitation introuvable';
  end if;
  select club_id into v_old from club_members where user_id = auth.uid() and role = 'admin';
  if v_old is null or v_old = v.club_id then raise exception 'Rien à changer'; end if;
  if exists (select 1 from club_members where club_id = v_old and user_id <> auth.uid()) then
    raise exception 'Ton club a d''autres bénévoles : transmets d''abord ton rôle';
  end if;
  if exists (select 1 from subscriptions where club_id = v_old and plan not in ('decouverte')) then
    raise exception 'Ton club a un forfait payant : résilie-le d''abord';
  end if;
  select plan into v_plan from subscriptions where club_id = v.club_id;
  select count(*) into v_count from club_members where club_id = v.club_id;
  if v_count >= seat_limit(v_plan) then raise exception 'Le forfait du club est complet'; end if;
  delete from clubs where id = v_old;
  insert into club_members (club_id, user_id, role, first_name)
    values (v.club_id, auth.uid(), 'membre', (select left(raw_user_meta_data ->> 'name', 60) from auth.users where id = auth.uid()))
    on conflict do nothing;
  delete from club_invites where id = p_invite;
  return v.club_id;
end $$;
revoke all on function public.switch_to_invite(uuid) from public, anon;
grant execute on function public.switch_to_invite(uuid) to authenticated;

-- Réseaux et infos du club (maj-2026-12-11-infos-club.sql)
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

-- Espace Organisateur (maj-2026-12-12-organisateur.sql)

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

-- =========================================================
-- Corrections du tribunal (copie de maj-2026-12-14-tribunal.sql)
-- =========================================================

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
-- ============================================================
-- Droits des bénévoles (2026-12-14, tribunal 4 : Mathis)
-- Le nom, le logo, les couleurs et les réseaux du club sont réservés à
-- l'administrateur. Les partenaires, l'effectif et le style restent
-- modifiables par tous les membres. À lancer une fois (relançable).
-- ============================================================
create or replace function public.clubs_admin_only()
returns trigger language plpgsql security definer set search_path = public as $$
declare k text;
begin
  -- Serveur (webhook Stripe, SQL Editor) ou administrateur : rien à vérifier
  if auth.uid() is null or public.is_admin(new.id) then return new; end if;
  foreach k in array array['name','color1','color2','colors_set','logo_path','discipline','city','instagram','facebook','website'] loop
    if (to_jsonb(new) -> k) is distinct from (to_jsonb(old) -> k) then
      raise exception 'Réservé à l''administrateur du club' using errcode = '42501';
    end if;
  end loop;
  return new;
end $$;
revoke all on function public.clubs_admin_only() from public, anon, authenticated;
drop trigger if exists clubs_admin_only on public.clubs;
create trigger clubs_admin_only before update on public.clubs
  for each row execute function public.clubs_admin_only();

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
