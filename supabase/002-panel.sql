-- =====================================================================
-- bashlab · 002: uloge (user, announcer, dev, admin), obavještenja,
-- postavke sajta i statistika za kontrol panel.
-- Pokreće se poslije setup.sql. Idempotentno.
-- =====================================================================

-- ---------- uloge ----------
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('user', 'announcer', 'dev', 'admin'));

-- ima li prijavljeni korisnik jednu od uloga (admin uvijek prolazi)
create or replace function private.has_role(roles text[])
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and not banned
      and (role = 'admin' or role = any (roles))
  );
$$;
revoke all on function private.has_role(text[]) from public;
grant execute on function private.has_role(text[]) to authenticated;

-- dev vidi aktivnost kao i admin
drop policy if exists "page_views: admin cita" on public.page_views;
create policy "page_views: admin cita" on public.page_views
  for select to authenticated
  using ((select private.has_role('{dev}')));

-- ---------- obavještenja (announcer, dev, admin) ----------
create table if not exists public.announcements (
  id          bigint generated always as identity primary key,
  author_id   uuid default auth.uid() references public.profiles (id) on delete set null,
  title       text not null check (char_length(btrim(title)) between 1 and 120),
  body        text check (char_length(body) <= 1000),
  level       text not null default 'info' check (level in ('info', 'success', 'warn')),
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz
);
create index if not exists announcements_active_idx on public.announcements (created_at desc) where active;
create index if not exists announcements_author_idx on public.announcements (author_id);

alter table public.announcements enable row level security;

drop policy if exists "announcements: svi vide aktivna" on public.announcements;
create policy "announcements: svi vide aktivna" on public.announcements
  for select to anon, authenticated
  using (active and (expires_at is null or expires_at > now()));

drop policy if exists "announcements: osoblje vidi sve" on public.announcements;
create policy "announcements: osoblje vidi sve" on public.announcements
  for select to authenticated
  using ((select private.has_role('{announcer,dev}')));

drop policy if exists "announcements: osoblje pise" on public.announcements;
create policy "announcements: osoblje pise" on public.announcements
  for insert to authenticated
  with check ((select private.has_role('{announcer,dev}')) and author_id = (select auth.uid()));

drop policy if exists "announcements: osoblje mijenja" on public.announcements;
create policy "announcements: osoblje mijenja" on public.announcements
  for update to authenticated
  using ((select private.has_role('{announcer,dev}')))
  with check ((select private.has_role('{announcer,dev}')));

drop policy if exists "announcements: osoblje brise" on public.announcements;
create policy "announcements: osoblje brise" on public.announcements
  for delete to authenticated
  using ((select private.has_role('{announcer,dev}')));

revoke all on public.announcements from anon, authenticated;
grant select on public.announcements to anon, authenticated;
grant insert (title, body, level, active, expires_at) on public.announcements to authenticated;
grant update (title, body, level, active, expires_at) on public.announcements to authenticated;
grant delete on public.announcements to authenticated;

-- ---------- postavke sajta (dev, admin) ----------
create table if not exists public.site_settings (
  key         text primary key check (key ~ '^[a-z0-9_]{1,40}$'),
  value       jsonb not null,
  updated_at  timestamptz not null default now(),
  updated_by  uuid default auth.uid() references public.profiles (id) on delete set null
);
create index if not exists site_settings_updated_by_idx on public.site_settings (updated_by);
alter table public.site_settings enable row level security;

drop policy if exists "settings: svi citaju" on public.site_settings;
create policy "settings: svi citaju" on public.site_settings
  for select to anon, authenticated using (true);

drop policy if exists "settings: dev mijenja" on public.site_settings;
create policy "settings: dev mijenja" on public.site_settings
  for update to authenticated
  using ((select private.has_role('{dev}')))
  with check ((select private.has_role('{dev}')));

drop policy if exists "settings: dev dodaje" on public.site_settings;
create policy "settings: dev dodaje" on public.site_settings
  for insert to authenticated
  with check ((select private.has_role('{dev}')));

revoke all on public.site_settings from anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant insert (key, value) on public.site_settings to authenticated;
grant update (value, updated_at, updated_by) on public.site_settings to authenticated;

insert into public.site_settings (key, value) values
  ('chat_enabled', 'true'),
  ('chat_title', '"Postavi upit"'),
  ('chat_guest_text', '"Prijavi se ili napravi nalog da nam pošalješ poruku."')
on conflict (key) do nothing;

-- ---------- statistika za panel (samo dev/admin; brojevi, bez sadržaja poruka) ----------
create or replace function public.panel_stats()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare res jsonb;
begin
  if not private.has_role('{dev}') then
    raise exception 'Nemaš pristup statistici';
  end if;
  select jsonb_build_object(
    'users_total',    (select count(*) from public.profiles),
    'users_new_7d',   (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'active_24h',     (select count(*) from public.profiles where last_seen_at > now() - interval '24 hours'),
    'online',         (select count(*) from public.profiles where last_seen_at > now() - interval '2 minutes'),
    'banned',         (select count(*) from public.profiles where banned),
    'messages_total', (select count(*) from public.messages),
    'messages_24h',   (select count(*) from public.messages where created_at > now() - interval '24 hours'),
    'views_24h',      (select count(*) from public.page_views where created_at > now() - interval '24 hours'),
    'roles',          (select coalesce(jsonb_object_agg(role, n), '{}') from (select role, count(*) n from public.profiles group by role) r),
    'days',           (select coalesce(jsonb_agg(jsonb_build_object('d', d::date, 'views', v, 'msgs', m) order by d), '[]')
                       from (select d,
                               (select count(*) from public.page_views pv where pv.created_at >= d and pv.created_at < d + interval '1 day') v,
                               (select count(*) from public.messages ms where ms.created_at >= d and ms.created_at < d + interval '1 day') m
                             from generate_series(date_trunc('day', now()) - interval '13 days', date_trunc('day', now()), interval '1 day') d) x)
  ) into res;
  return res;
end;
$$;
revoke all on function public.panel_stats() from public, anon;
grant execute on function public.panel_stats() to authenticated;
