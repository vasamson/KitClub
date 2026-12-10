-- KitClub : qui peut supprimer quoi (10 décembre 2026)
-- Les bénévoles ajoutent et modifient ; seul l'administrateur supprime des coureurs, des photos et des logos.
-- (Les visuels : leur auteur ou l'administrateur, voir maj-2026-12-10-equipe.sql.)
-- À lancer une fois dans Supabase › SQL Editor (le script peut être relancé sans risque).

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
