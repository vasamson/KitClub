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
