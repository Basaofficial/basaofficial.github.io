-- =====================================================================
-- bashlab · 006: obavijesti koje admin ručno šalje u aplikacije (Bash Dev).
-- Aplikacije ih čitaju bez prijave, a slati, povlačiti i brisati smije samo admin.
-- Pokreće se jednom u Supabase Dashboard → SQL Editor. Idempotentno.
-- =====================================================================
create table if not exists public.app_messages (
  id          bigint generated always as identity primary key,
  author_id   uuid default auth.uid() references public.profiles (id) on delete set null,
  app         text not null check (app ~ '^[a-z0-9-]{1,30}$'),                      -- 'tonal' ili 'all'
  platform    text not null default 'all' check (platform in ('all', 'android', 'windows')),
  device      text check (device ~ '^[A-Z0-9]{6}$'),                                -- probna poruka za jedan uređaj
  kind        text not null default 'info' check (kind in ('info', 'update', 'warn')),
  title       text not null check (char_length(btrim(title)) between 1 and 80),
  body        text not null default '' check (char_length(body) <= 600),
  url         text check (url ~ '^https://[^\s"<>]+$' and char_length(url) <= 500),
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '30 days'
);
create index if not exists app_messages_active_idx on public.app_messages (app, id desc) where active;
create index if not exists app_messages_author_idx on public.app_messages (author_id);

alter table public.app_messages enable row level security;

drop policy if exists "app_messages: svi vide aktivne" on public.app_messages;
create policy "app_messages: svi vide aktivne" on public.app_messages
  for select to anon, authenticated using (active and expires_at > now());

drop policy if exists "app_messages: admin vidi sve" on public.app_messages;
create policy "app_messages: admin vidi sve" on public.app_messages
  for select to authenticated using ((select private.is_admin()));

drop policy if exists "app_messages: admin salje" on public.app_messages;
create policy "app_messages: admin salje" on public.app_messages
  for insert to authenticated
  with check ((select private.is_admin()) and author_id = (select auth.uid()));

drop policy if exists "app_messages: admin mijenja" on public.app_messages;
create policy "app_messages: admin mijenja" on public.app_messages
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

drop policy if exists "app_messages: admin brise" on public.app_messages;
create policy "app_messages: admin brise" on public.app_messages
  for delete to authenticated using ((select private.is_admin()));

-- author_id se ne daje preko API-ja
revoke all on public.app_messages from anon, authenticated;
grant select (id, app, platform, device, kind, title, body, url, active, created_at, expires_at) on public.app_messages to anon, authenticated;
grant insert (app, platform, device, kind, title, body, url, expires_at) on public.app_messages to authenticated;
grant update (active) on public.app_messages to authenticated;
grant delete on public.app_messages to authenticated;

notify pgrst, 'reload schema';
