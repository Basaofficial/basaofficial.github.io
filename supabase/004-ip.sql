-- =====================================================================
-- bashlab · 004: IP adrese i uređaji prijavljenih korisnika (samo admin).
-- Podaci dolaze iz auth.sessions (Supabase ih bilježi pri prijavi i
-- osvježavanju sesije). Dev i announcer ih NE vide.
-- =====================================================================
create or replace function public.panel_sessions()
returns table (user_id uuid, ip text, user_agent text, created_at timestamptz, last_active timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Samo admin vidi IP adrese';
  end if;
  return query
    select s.user_id, host(s.ip), s.user_agent, s.created_at,
           greatest(s.updated_at, s.refreshed_at::timestamptz, s.created_at)
    from auth.sessions s
    order by greatest(s.updated_at, s.refreshed_at::timestamptz, s.created_at) desc
    limit 500;
end;
$$;
revoke all on function public.panel_sessions() from public, anon;
grant execute on function public.panel_sessions() to authenticated;
