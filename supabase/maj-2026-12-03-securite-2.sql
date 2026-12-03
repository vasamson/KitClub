-- =========================================================
-- KitClub — suite du renforcement (avertissements du Security Advisor)
-- À coller dans Supabase › SQL Editor › New query, puis « Run ». Peut être relancé sans risque.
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
