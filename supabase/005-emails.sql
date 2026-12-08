-- =====================================================================
-- bashlab · 005: e-mail adrese korisnika za kontrol panel (samo admin).
-- E-mailovi su u auth.users, koji nije dostupan preko API-ja; ova
-- funkcija ih vraća samo adminu. Dev i announcer ih NE vide.
-- =====================================================================
create or replace function public.panel_emails()
returns table (user_id uuid, email text, confirmed boolean, provider text, last_sign_in timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Samo admin vidi e-mail adrese';
  end if;
  return query
    select u.id, u.email::text, u.email_confirmed_at is not null,
           coalesce(u.raw_app_meta_data ->> 'provider', 'email'), u.last_sign_in_at
    from auth.users u;
end;
$$;
revoke all on function public.panel_emails() from public, anon;
grant execute on function public.panel_emails() to authenticated;
