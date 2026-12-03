-- =========================================================
-- KitClub — renforcement de la sécurité (3 décembre 2026)
-- À coller dans Supabase › SQL Editor › New query, puis « Run ».
-- Peut être relancé sans risque.
--
-- Ce que ça ajoute :
--   1. Un compte ne peut créer qu'UN club (sinon : nouveaux clubs à l'infini
--      pour récupérer sans cesse 3 visuels offerts).
--   2. Des limites de taille sur tout ce qui vient du navigateur (noms, textes,
--      listes, visuels) : personne ne peut remplir la base avec des données énormes.
--   3. Des quotas : coureurs, invitations, photos et fichiers par club,
--      plus petits pour le forfait Découverte.
--   4. Les fichiers d'un club doivent rester dans son propre dossier.
--   5. Taille maximale d'un fichier : 5 Mo (les photos sont réduites à ~300 Ko par l'appli).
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
