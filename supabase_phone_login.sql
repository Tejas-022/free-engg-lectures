-- Run once in Supabase → SQL Editor (after supabase_setup.sql).
-- Adds the mobile number to students and lets them log in with mobile number + password.

-- 1. Mobile number: 10-digit Indian number, one account per number.
alter table public.students add column if not exists phone text;
create unique index if not exists students_phone_key on public.students (phone) where phone is not null;

-- 2. Failed phone logins, to block guessing (10 wrong passwords = 15 minute lock). No policies: only the functions below use it.
create table if not exists public.login_attempts (
  phone     text primary key,
  fails     int not null default 0,
  last_fail timestamptz
);
alter table public.login_attempts enable row level security;

-- 3. Phone login: returns the account's email only if the password is right, so emails can't be looked up by number.
create or replace function public.email_for_phone_login(p_phone text, p_password text)
returns text
language plpgsql security definer
set search_path = public, extensions, auth
as $$
declare v_email text; v_hash text; v_fails int; v_last timestamptz;
begin
  if p_phone !~ '^[6-9][0-9]{9}$' or coalesce(p_password, '') = '' then return null; end if;
  select fails, last_fail into v_fails, v_last from public.login_attempts where phone = p_phone;
  if v_fails >= 10 and v_last > now() - interval '15 minutes' then raise exception 'too_many_attempts'; end if;
  select u.email, u.encrypted_password into v_email, v_hash
    from public.students s join auth.users u on lower(u.email) = s.email
    where s.phone = p_phone limit 1;
  if v_hash is not null and v_hash = extensions.crypt(p_password, v_hash) then
    delete from public.login_attempts where phone = p_phone;
    return v_email;
  end if;
  insert into public.login_attempts as a (phone, fails, last_fail) values (p_phone, 1, now())
    on conflict (phone) do update
    set fails = case when a.last_fail < now() - interval '15 minutes' then 1 else a.fails + 1 end, last_fail = now();
  return null;
end $$;

-- 4. Sign-up check: is this number already used by a different email?
create or replace function public.phone_taken(p_phone text, p_email text)
returns boolean
language sql security definer
set search_path = public
as $$
  select exists (select 1 from public.students where phone = p_phone and email <> lower(p_email));
$$;

revoke all on function public.email_for_phone_login(text, text) from public;
revoke all on function public.phone_taken(text, text) from public;
grant execute on function public.email_for_phone_login(text, text) to anon, authenticated;
grant execute on function public.phone_taken(text, text) to anon, authenticated;
