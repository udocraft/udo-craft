-- Company details (phones, IBAN, tax numbers) are the cms_content row 'company'.
-- "Staff write cms_content" lets every editor change any row with their own session, past the
-- admin API. Restrictive policies are added on top of it: this row is for administrators only.
-- The admin API uses the service role and is not affected.
-- Needs 20261226200000_viewer_read_only.sql first.

create or replace function public.is_staff_admin()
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
      and r.name = 'admin'
  );
$$;

revoke execute on function public.is_staff_admin() from public, anon;
grant execute on function public.is_staff_admin() to authenticated, service_role;

drop policy if exists "Company details insert by admins" on public.cms_content;
create policy "Company details insert by admins" on public.cms_content as restrictive for insert to authenticated
  with check (slug <> 'company' or public.is_staff_admin());

drop policy if exists "Company details update by admins" on public.cms_content;
create policy "Company details update by admins" on public.cms_content as restrictive for update to authenticated
  using (slug <> 'company' or public.is_staff_admin())
  with check (slug <> 'company' or public.is_staff_admin());

drop policy if exists "Company details delete by admins" on public.cms_content;
create policy "Company details delete by admins" on public.cms_content as restrictive for delete to authenticated
  using (slug <> 'company' or public.is_staff_admin());
