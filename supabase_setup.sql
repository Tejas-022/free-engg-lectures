-- Run once in Supabase → SQL Editor. Creates the sign-up table with Row Level Security.
create table if not exists public.students (
  id           bigint generated always as identity primary key,
  created_at   timestamptz not null default now(),
  user_id      uuid references auth.users(id) on delete set null,
  name         text not null,
  email        text not null unique,
  college      text,
  branch       text,
  semester     text,
  heard_from   text,
  interests    text[] default '{}',
  next_subject text,
  consent      boolean not null default false
);

alter table public.students enable row level security;

-- Anyone may sign up (insert), but only with consent ticked.
create policy "public can sign up" on public.students
  for insert to anon, authenticated with check (consent = true);

-- A signed-in student can read and update only their own row.
create policy "read own row" on public.students
  for select to authenticated using (email = auth.jwt() ->> 'email');
create policy "update own row" on public.students
  for update to authenticated using (email = auth.jwt() ->> 'email');

-- Nobody can read other students' data through the website.
-- You (the owner) see everything in Supabase → Table Editor, and can export it as CSV.
