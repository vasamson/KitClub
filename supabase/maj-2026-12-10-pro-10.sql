-- KitClub : le forfait Club Pro passe à 10 utilisateurs (10 décembre 2026)
-- À lancer une fois dans Supabase › SQL Editor.
create or replace function public.seat_limit(p_plan text)
returns integer language sql immutable set search_path = public as $$
  select case p_plan when 'decouverte' then 1 when 'pro' then 10 when 'admin' then 1000 else 3 end;
$$;
