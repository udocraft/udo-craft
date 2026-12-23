-- AI quota, changed only by the server.
--
-- 20260427000000_user_ai_quota.sql was never applied to production, and it let a signed-in
-- customer reset their own counter and let anyone raise another user's. This file replaces
-- it: it creates what is missing and closes both, so run it instead of the old one.
-- Safe to repeat, and safe where the old file has already run. Existing counters are kept.

begin;

create table if not exists public.user_ai_quota (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  attempts_used integer     not null default 0,
  updated_at    timestamptz not null default now()
);

alter table public.user_ai_quota enable row level security;

-- Customers read their own counter (/api/ai/quota) and never write it.
drop policy if exists "quota_insert_own" on public.user_ai_quota;
drop policy if exists "quota_update_own" on public.user_ai_quota;
drop policy if exists "quota_select_own" on public.user_ai_quota;
create policy "quota_select_own" on public.user_ai_quota
  for select to authenticated using (user_id = auth.uid());

revoke all on public.user_ai_quota from public, anon, authenticated;
grant select on public.user_ai_quota to authenticated;
grant select, insert, update, delete on public.user_ai_quota to service_role;

-- Adds one attempt and returns the new count. Called by /api/ai/generate in both apps.
create or replace function public.increment_ai_quota(p_user_id uuid)
returns integer
language sql
security definer
set search_path = ''
as $$
  insert into public.user_ai_quota as q (user_id, attempts_used)
  values (p_user_id, 1)
  on conflict (user_id) do update
    set attempts_used = q.attempts_used + 1, updated_at = now()
  returning q.attempts_used;
$$;

revoke all on function public.increment_ai_quota(uuid) from public, anon, authenticated;
grant execute on function public.increment_ai_quota(uuid) to service_role;

commit;
