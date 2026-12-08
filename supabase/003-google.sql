-- =====================================================================
-- bashlab · 003: prijava preko Googlea.
-- Google ne šalje korisničko ime, pa ga pravimo iz imena ili e-maila
-- i dodajemo brojeve dok ne bude slobodno. Ručna registracija i dalje
-- odbija zauzeto ime (korisnik ga sam bira).
-- =====================================================================
create or replace function private.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  meta  jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  chosen text := nullif(btrim(meta ->> 'username'), '');
  uname text;
  base  text;
  dname text := nullif(left(btrim(coalesce(meta ->> 'display_name', meta ->> 'full_name', meta ->> 'name')), 40), '');
  i int := 0;
begin
  if chosen is not null then
    -- ručna registracija: ime mora biti ispravno i slobodno
    if chosen !~ '^[A-Za-z0-9_.]{3,24}$' then raise exception 'USERNAME_INVALID'; end if;
    if exists (select 1 from public.profiles where lower(username) = lower(chosen)) then raise exception 'USERNAME_TAKEN'; end if;
    uname := chosen;
  else
    -- Google i ostali: napravi ime iz imena ili dijela e-maila prije @
    base := regexp_replace(
              translate(lower(coalesce(meta ->> 'name', split_part(coalesce(new.email, ''), '@', 1))),
                        'čćžšđ ', 'cczsd.'),
              '[^a-z0-9_.]', '', 'g');
    base := left(trim(both '.' from base), 18);
    if char_length(base) < 3 then base := 'user' || substr(replace(new.id::text, '-', ''), 1, 4); end if;
    uname := base;
    while exists (select 1 from public.profiles where lower(username) = lower(uname)) loop
      i := i + 1;
      uname := base || (floor(random() * 9000) + 1000)::int;
      if i > 20 then uname := 'user_' || substr(replace(new.id::text, '-', ''), 1, 10); exit; end if;
    end loop;
  end if;

  insert into public.profiles (id, username, display_name) values (new.id, uname, dname);
  return new;
end;
$$;
revoke all on function private.handle_new_user() from public;
