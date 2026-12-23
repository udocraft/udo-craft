-- Deleting orders is limited to managers and administrators in the admin app, which deletes with
-- the service role. The old policy also let any active staff member, sewing roles included, delete
-- orders directly with their own session, past that check. Staff keep read, create and update;
-- no policy allows delete, so the database refuses it. The app never deletes orders from the browser.

drop policy if exists "Staff manage leads" on public.leads;
drop policy if exists "Staff read leads" on public.leads;
drop policy if exists "Staff create leads" on public.leads;
drop policy if exists "Staff update leads" on public.leads;

create policy "Staff read leads" on public.leads for select to authenticated
  using (public.is_staff_member());

create policy "Staff create leads" on public.leads for insert to authenticated
  with check (public.is_staff_member());

create policy "Staff update leads" on public.leads for update to authenticated
  using (public.is_staff_member()) with check (public.is_staff_member());
