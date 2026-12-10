-- KitClub : mise à jour « équipe » du 10 décembre 2026
-- À lancer une fois dans Supabase › SQL Editor (le script peut être relancé sans risque).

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
