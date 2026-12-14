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
