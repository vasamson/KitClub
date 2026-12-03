-- KitClub — mise à jour du 3 décembre 2026 : suppression du compte.
-- À coller dans Supabase › SQL Editor › New query, puis « Run ». Peut être relancé sans risque.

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
