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

drop policy if exists banks_read on public.question_banks;
create policy banks_read on public.question_banks for select to authenticated using (public.is_allowed());
drop policy if exists banks_write on public.question_banks;
create policy banks_write on public.question_banks for all to authenticated using (public.is_allowed()) with check (public.is_allowed());

drop policy if exists progress_own on public.progress;
create policy progress_own on public.progress for all to authenticated
  using (auth.uid() = user_id and public.is_allowed())
  with check (auth.uid() = user_id and public.is_allowed());

-- Replace with your own email (lower-case):
-- insert into public.allowed_emails (email) values ('you@example.com');
