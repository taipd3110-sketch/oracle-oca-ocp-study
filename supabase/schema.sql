-- Run once in Supabase Dashboard → SQL Editor.
-- Question banks are readable only by signed-in users whose email is in allowed_emails.

create table if not exists public.allowed_emails (email text primary key);

create table if not exists public.question_banks (
  exam text primary key,
  questions jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.progress (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.allowed_emails enable row level security;   -- no policies: invisible to clients
alter table public.question_banks enable row level security;
alter table public.progress enable row level security;

-- True only for the caller's own auth.users row: email in allowlist (case-insensitive) AND confirmed.
create or replace function public.is_allowed() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from auth.users u
    join public.allowed_emails a on lower(a.email) = lower(u.email)
    where u.id = auth.uid()
      and u.email_confirmed_at is not null);
$$;
revoke execute on function public.is_allowed() from public, anon;
grant execute on function public.is_allowed() to authenticated;

-- One policy for read+write (avoids multiple-permissive-policy on SELECT);
-- is_allowed()/auth.uid() wrapped in (select ...) so they run once per statement (initplan), not per row.
drop policy if exists banks_read on public.question_banks;
drop policy if exists banks_write on public.question_banks;
drop policy if exists banks_all on public.question_banks;
create policy banks_all on public.question_banks for all to authenticated
  using ((select public.is_allowed())) with check ((select public.is_allowed()));

drop policy if exists progress_own on public.progress;
create policy progress_own on public.progress for all to authenticated
  using ((select auth.uid()) = user_id and (select public.is_allowed()))
  with check ((select auth.uid()) = user_id and (select public.is_allowed()));

-- If the rls_auto_enable() event-trigger helper exists (auto-enables RLS on new public tables),
-- keep it off the REST API surface.
do $$ begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
             where p.proname='rls_auto_enable' and n.nspname='public') then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;

-- Replace with your own email (lower-case):
-- insert into public.allowed_emails (email) values ('you@example.com');
