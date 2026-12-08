-- =====================================================================
-- bashlab · korisnici, chat i permisije (Supabase)
-- Pokreni JEDNOM u Supabase Dashboard → SQL Editor → New query → Run.
-- Skripta je idempotentna: smiješ je pokrenuti ponovo.
-- Nakon toga pokreni supabase/make-admin.sql da sebi daš admin ulogu.
-- =====================================================================

-- ---------- privatna šema (nije izložena preko API-ja) ----------
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- ---------- profili ----------
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  username      text not null check (username ~ '^[A-Za-z0-9_.]{3,24}$'),
  display_name  text check (char_length(display_name) <= 40),
  role          text not null default 'user' check (role in ('user', 'admin')),
  permissions   text[] not null default '{chat}',
  banned        boolean not null default false,
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz
);
create unique index if not exists profiles_username_lower_idx on public.profiles (lower(username));
create index if not exists profiles_last_seen_idx on public.profiles (last_seen_at desc);

-- ---------- poruke (chat 1 na 1) ----------
create table if not exists public.messages (
  id            bigint generated always as identity primary key,
  sender_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  recipient_id  uuid not null references public.profiles (id) on delete cascade,
  body          text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at    timestamptz not null default now(),
  read_at       timestamptz,
  check (sender_id <> recipient_id)
);
create index if not exists messages_pair_idx on public.messages (sender_id, recipient_id, created_at desc);
create index if not exists messages_recipient_unread_idx on public.messages (recipient_id) where read_at is null;

-- ---------- aktivnost (koje stranice korisnik otvara) ----------
create table if not exists public.page_views (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  path        text not null check (char_length(path) between 1 and 300),
  created_at  timestamptz not null default now()
);
create index if not exists page_views_created_idx on public.page_views (created_at desc);
create index if not exists page_views_user_idx on public.page_views (user_id, created_at desc);

-- ---------- pomoćne funkcije (u privatnoj šemi, ne mogu se zvati preko API-ja) ----------
create or replace function private.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and not banned
  );
$$;

create or replace function private.has_perm(perm text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and not banned
      and (role = 'admin' or perm = any (permissions))
  );
$$;

revoke all on function private.is_admin() from public;
revoke all on function private.has_perm(text) from public;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.has_perm(text) to authenticated;

-- ---------- novi korisnik → automatski profil ----------
-- Korisničko ime dolazi iz registracije. Zauzeto ili neispravno ime prekida registraciju.
-- (username nije podatak za autorizaciju, pa je user_metadata ovdje u redu.)
create or replace function private.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  uname text := nullif(btrim(new.raw_user_meta_data ->> 'username'), '');
begin
  if uname is null then
    uname := 'user_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;
  if uname !~ '^[A-Za-z0-9_.]{3,24}$' then
    raise exception 'USERNAME_INVALID';
  end if;
  if exists (select 1 from public.profiles where lower(username) = lower(uname)) then
    raise exception 'USERNAME_TAKEN';
  end if;
  insert into public.profiles (id, username, display_name)
  values (new.id, uname, nullif(left(btrim(new.raw_user_meta_data ->> 'display_name'), 40), ''));
  return new;
end;
$$;
revoke all on function private.handle_new_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------- zaštita: ulogu, permisije i ban mijenja samo admin ----------
-- SECURITY INVOKER: preko API-ja je current_user 'authenticated', u SQL Editoru 'postgres'.
create or replace function private.guard_profile_update()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.id is distinct from old.id or new.created_at is distinct from old.created_at then
    raise exception 'Ovo polje se ne može mijenjati';
  end if;
  if current_user in ('anon', 'authenticated') then
    if (new.role is distinct from old.role
        or new.permissions is distinct from old.permissions
        or new.banned is distinct from old.banned)
       and not private.is_admin() then
      raise exception 'Samo admin može mijenjati ulogu, permisije i ban';
    end if;
    if old.id = (select auth.uid())
       and (new.role is distinct from old.role or new.banned is distinct from old.banned) then
      raise exception 'Ne možeš mijenjati vlastitu ulogu ili ban';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_profile_update on public.profiles;
create trigger guard_profile_update
  before update on public.profiles
  for each row execute function private.guard_profile_update();

-- ---------- RLS ----------
alter table public.profiles   enable row level security;
alter table public.messages   enable row level security;
alter table public.page_views enable row level security;

-- profili: svaki prijavljeni korisnik vidi listu korisnika (za chat)
drop policy if exists "profiles: prijavljeni vide" on public.profiles;
create policy "profiles: prijavljeni vide" on public.profiles
  for select to authenticated using (true);

drop policy if exists "profiles: svoj profil" on public.profiles;
create policy "profiles: svoj profil" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "profiles: admin mijenja" on public.profiles;
create policy "profiles: admin mijenja" on public.profiles
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- poruke: vidiš samo svoje razgovore
drop policy if exists "messages: svoji razgovori" on public.messages;
create policy "messages: svoji razgovori" on public.messages
  for select to authenticated
  using ((select auth.uid()) in (sender_id, recipient_id));

-- slati može samo onaj ko ima permisiju 'chat' i nije banovan, i samo nekome ko nije banovan
drop policy if exists "messages: slanje" on public.messages;
create policy "messages: slanje" on public.messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and (select private.has_perm('chat'))
    and exists (select 1 from public.profiles p where p.id = recipient_id and not p.banned)
  );

-- primalac označava poruke kao pročitane
drop policy if exists "messages: oznaci procitano" on public.messages;
create policy "messages: oznaci procitano" on public.messages
  for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

-- aktivnost: korisnik upisuje svoju, samo admin čita
drop policy if exists "page_views: upis" on public.page_views;
create policy "page_views: upis" on public.page_views
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "page_views: admin cita" on public.page_views;
create policy "page_views: admin cita" on public.page_views
  for select to authenticated
  using ((select private.is_admin()));

-- ---------- pristup preko Data API-ja ----------
revoke all on public.profiles, public.messages, public.page_views from anon;
revoke all on public.profiles, public.messages, public.page_views from authenticated;

grant select on public.profiles to authenticated;
grant update (username, display_name, last_seen_at, role, permissions, banned) on public.profiles to authenticated;

grant select, insert on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;

grant select, insert on public.page_views to authenticated;

-- ---------- Realtime za nove poruke ----------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
