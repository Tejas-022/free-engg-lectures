-- Automatic emails for Free Engg Lectures. Run once in Supabase → SQL Editor (after supabase_setup.sql).
-- Sends through your Brevo account. Before running, put your Brevo API key in the Vault by running this ONE line on its own
-- (replace the text in quotes with your key, from Brevo → SMTP & API → API Keys):
--   select vault.create_secret('PASTE-YOUR-BREVO-API-KEY-HERE', 'brevo_api_key');

create extension if not exists pg_net;

-- Students can opt out with the link at the bottom of every email.
alter table public.students add column if not exists unsubscribed boolean not null default false;

-- Email templates (the welcome email is kept up to date automatically by the GitHub action). Not readable from the website.
create table if not exists public.mail_templates (
  key text primary key,
  subject text not null,
  html text not null,
  updated_at timestamptz not null default now()
);
alter table public.mail_templates enable row level security;

-- A random secret for unsubscribe links, created once.
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'unsub_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(24), 'hex'), 'unsub_secret');
  end if;
end $$;

create or replace function public.unsub_token(p_email text) returns text
language sql security definer set search_path = public, extensions as $$
  select encode(extensions.hmac(lower(p_email), (select decrypted_secret from vault.decrypted_secrets where name = 'unsub_secret'), 'sha256'), 'hex');
$$;
revoke all on function public.unsub_token(text) from public, anon, authenticated;

-- Called by the unsubscribe link on the website. Works only with the right token for that email.
create or replace function public.unsubscribe(p_email text, p_token text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if p_email is null or p_token is null or p_token <> public.unsub_token(p_email) then return false; end if;
  update public.students set unsubscribed = true where email = lower(p_email);
  return true;
end $$;
revoke all on function public.unsubscribe(text, text) from public;
grant execute on function public.unsubscribe(text, text) to anon, authenticated;

-- Sends one email through Brevo. {{name}} and {{unsub}} in the HTML are filled in per student.
create or replace function public.send_mail(p_to text, p_name text, p_subject text, p_html text) returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare
  k text;
  first text := coalesce(nullif(split_part(trim(coalesce(p_name, '')), ' ', 1), ''), 'there');
  unsub text;
begin
  select decrypted_secret into k from vault.decrypted_secrets where name = 'brevo_api_key';
  if k is null then raise exception 'brevo_api_key is missing from the Vault'; end if;
  first := replace(replace(replace(first, '&', '&amp;'), '<', '&lt;'), '>', '&gt;');
  unsub := 'https://tejas-022.github.io/free-engg-lectures/#unsubscribe=' || replace(lower(p_to), '@', '%40') || ':' || public.unsub_token(p_to);
  return net.http_post(
    url := 'https://api.brevo.com/v3/smtp/email',
    headers := jsonb_build_object('api-key', k, 'content-type', 'application/json', 'accept', 'application/json'),
    body := jsonb_build_object(
      'sender', jsonb_build_object('name', 'Free Engg Lectures', 'email', 'freeengsupport@gmail.com'),
      'to', jsonb_build_array(jsonb_build_object('email', lower(p_to))),
      'subject', p_subject,
      'htmlContent', replace(replace(p_html, '{{name}}', first), '{{unsub}}', unsub)
    )
  );
end $$;
revoke all on function public.send_mail(text, text, text, text) from public, anon, authenticated;

-- New-lecture announcement to every student who hasn't unsubscribed. Only the GitHub action (service role) can call it.
-- p_test_to: send only to that address (for a test run).
create or replace function public.announce(p_subject text, p_html text, p_test_to text default null) returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  if p_test_to is not null and p_test_to <> '' then
    perform public.send_mail(p_test_to, '', p_subject, p_html);
    return 1;
  end if;
  for r in select name, email from public.students where consent and not unsubscribed order by id loop
    perform public.send_mail(r.email, r.name, p_subject, p_html);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.announce(text, text, text) from public, anon, authenticated;
grant execute on function public.announce(text, text, text) to service_role;

-- Welcome email for every new sign-up. Never blocks the sign-up if sending fails.
create or replace function public.welcome_email() returns trigger
language plpgsql security definer set search_path = public as $$
declare t record;
begin
  if new.consent then
    select subject, html into t from public.mail_templates where key = 'welcome';
    if found then perform public.send_mail(new.email, new.name, t.subject, t.html); end if;
  end if;
  return new;
exception when others then
  return new;
end $$;
drop trigger if exists students_welcome on public.students;
create trigger students_welcome after insert on public.students
  for each row execute function public.welcome_email();
