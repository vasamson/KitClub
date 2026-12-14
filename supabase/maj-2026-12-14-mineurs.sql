-- ============================================================
-- Accord des parents pour les coureurs mineurs (2026-12-14)
-- Avant d'ajouter la photo d'un coureur Junior, Cadet ou Minime, le club
-- confirme en un clic qu'il a l'accord des parents. On garde en ligne
-- la date et le membre qui a confirmé. À lancer une fois (relançable).
-- ============================================================
alter table public.riders add column if not exists minor_ok_at timestamptz;
alter table public.riders add column if not exists minor_ok_by uuid references auth.users(id) on delete set null;

-- La date et l'auteur sont posés par le serveur : impossible de les inventer depuis le navigateur
create or replace function public.riders_minor_ok()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.minor_ok_at is null then
    new.minor_ok_by := null;
  elsif tg_op = 'INSERT' or old.minor_ok_at is null then
    new.minor_ok_at := now();
    new.minor_ok_by := auth.uid();
  else
    new.minor_ok_at := old.minor_ok_at;
    new.minor_ok_by := old.minor_ok_by;
  end if;
  return new;
end $$;
revoke all on function public.riders_minor_ok() from public, anon, authenticated;
drop trigger if exists riders_minor_ok on public.riders;
create trigger riders_minor_ok before insert or update on public.riders
  for each row execute function public.riders_minor_ok();
