-- Bash DJ: spremište za MP3 pjesme.
-- Pokreni JEDNOM u Supabase Dashboard → SQL Editor → New query → Run.
-- Prijavljeni korisnici šalju MP3 (do 20 MB) u svoj folder, a svi u sobi ih mogu slušati.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dj', 'dj', true, 20971520,
        array['audio/mpeg','audio/mp3','audio/mp4','audio/x-m4a','audio/aac','audio/ogg','audio/wav','audio/x-wav','audio/webm','audio/flac'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "dj: slanje u svoj folder" on storage.objects;
create policy "dj: slanje u svoj folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'dj'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.banned)
  );

drop policy if exists "dj: brisanje svojih" on storage.objects;
create policy "dj: brisanje svojih" on storage.objects
  for delete to authenticated
  using (bucket_id = 'dj' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Čitanje: bucket je javan, pa linkovi na pjesme rade svima bez naloga.
