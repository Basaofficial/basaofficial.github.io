-- Daje admin ulogu tvom nalogu.
-- 1) Registruj se na stranici /racun/ i potvrdi e-mail.
-- 2) Upiši svoj e-mail ispod umjesto TVOJ@EMAIL.COM.
-- 3) Pokreni u Supabase Dashboard → SQL Editor.

update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'TVOJ@EMAIL.COM');

-- provjera: treba vratiti tvoj nalog s role = admin
select p.username, p.role, p.permissions
from public.profiles p
join auth.users u on u.id = p.id
where u.email = 'TVOJ@EMAIL.COM';
