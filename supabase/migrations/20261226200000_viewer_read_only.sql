-- The admin offers a Viewer role. is_staff_member() is true for every active role, and all
-- "Staff ..." write policies use it, so a viewer could change data directly with their own session.
-- Writing now needs is_staff_editor(). Reading keeps is_staff_member().
-- Needs 20261226100000_leads_delete_server_only.sql first.

create or replace function public.is_staff_editor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.memberships m
    join public.roles r on r.id = m.role_id
    where m.user_id = auth.uid()
      and m.status = 'active'
      and r.name in ('admin', 'manager', 'sewer', 'seamstress')
  );
$$;

revoke execute on function public.is_staff_editor() from public, anon;
grant execute on function public.is_staff_editor() to authenticated, service_role;

do $$
declare
  p record;
begin
  for p in
    select tablename, policyname, cmd from pg_policies
    where schemaname = 'public' and cmd <> 'SELECT' and policyname like 'Staff %'
      and coalesce(qual, with_check) like '%is_staff_member()%'
  loop
    execute format('alter policy %I on public.%I', p.policyname, p.tablename)
      || case when p.cmd <> 'INSERT' then ' using (public.is_staff_editor())' else '' end
      || case when p.cmd <> 'DELETE' then ' with check (public.is_staff_editor())' else '' end;
  end loop;
end $$;

-- "Staff manage messages" also covered reading, which the live inbox updates need for every role.
drop policy if exists "Staff read messages" on public.messages;
create policy "Staff read messages" on public.messages for select to authenticated
  using (public.is_staff_member());

-- Last, so that nobody can get the role before it is read-only.
insert into public.roles (name, description) values ('viewer', 'Read-only admin access')
on conflict (name) do nothing;
