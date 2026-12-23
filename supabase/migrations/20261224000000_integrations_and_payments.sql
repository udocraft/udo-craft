-- Integrations with encrypted keys, and card payments.
--
-- 1. app_settings was readable and writable by every signed-in user, customers included.
-- 2. Provider keys move out of app_settings into Supabase Vault (encrypted at rest).
-- 3. payments / payment_attempts: a payment link per order, one attempt per provider invoice.

begin;

-- ── 1. app_settings: staff only ─────────────────────────────────────────────

-- Production never got this table, so everything about it is conditional.
do $$ begin
  if to_regclass('public.app_settings') is null then return; end if;
  drop policy if exists "Allow authenticated users to read app_settings" on public.app_settings;
  drop policy if exists "Allow authenticated users to insert app_settings" on public.app_settings;
  drop policy if exists "Allow authenticated users to update app_settings" on public.app_settings;
  drop policy if exists "Staff manage app_settings" on public.app_settings;
  create policy "Staff manage app_settings" on public.app_settings for all to authenticated
    using (public.is_staff_member()) with check (public.is_staff_member());
end $$;

-- ── 2. Integrations ─────────────────────────────────────────────────────────

create extension if not exists supabase_vault;

create table if not exists public.integrations (
  provider     text primary key check (provider in (
    'monobank', 'portmone', 'keycrm', 'nova_poshta', 'telegram_client', 'telegram_team', 'instagram')),
  enabled      boolean not null default false,
  -- Settings that are not secret. Keys live in Vault under the name 'integration_<provider>'.
  config       jsonb not null default '{}',
  test_ok      boolean,
  test_message text,
  tested_at    timestamptz,
  updated_at   timestamptz not null default now(),
  updated_by   uuid references auth.users (id) on delete set null,
  constraint integrations_live_needs_test check (not enabled or test_ok is true)
);
-- Customers see one "pay by card" option: only one payment provider can be live.
create unique index if not exists integrations_one_live_payment_provider
  on public.integrations ((true)) where enabled and provider in ('monobank', 'portmone');

alter table public.integrations enable row level security;
-- No policies: only the server (service role) may use it.
revoke all on public.integrations from anon, authenticated;

-- Saves keys, settings and the test result together. p_secrets is the complete set of keys;
-- null keeps the stored ones.
create or replace function public.integration_save(
  p_provider text, p_secrets jsonb, p_config jsonb, p_enabled boolean,
  p_test_ok boolean, p_test_message text, p_user uuid default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := 'integration_' || p_provider;
  v_id uuid;
begin
  if p_enabled and p_provider in ('monobank', 'portmone') then
    update public.integrations set enabled = false, updated_at = now()
      where provider in ('monobank', 'portmone') and provider <> p_provider and enabled;
  end if;

  insert into public.integrations as i (provider, enabled, config, test_ok, test_message, tested_at, updated_by)
    values (p_provider, p_enabled, coalesce(p_config, '{}'), p_test_ok, p_test_message, now(), p_user)
    on conflict (provider) do update set
      enabled = excluded.enabled, config = excluded.config, test_ok = excluded.test_ok,
      test_message = excluded.test_message, tested_at = excluded.tested_at,
      updated_at = now(), updated_by = coalesce(excluded.updated_by, i.updated_by);

  if p_secrets is not null then
    select id into v_id from vault.secrets where name = v_name;
    if v_id is null then
      perform vault.create_secret(p_secrets::text, v_name);
    else
      perform vault.update_secret(v_id, p_secrets::text);
    end if;
  end if;
end $$;

create or replace function public.integration_delete(p_provider text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from vault.secrets where name = 'integration_' || p_provider;
  delete from public.integrations where provider = p_provider;
end $$;

create or replace function public.integrations_load() returns setof jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(i) || jsonb_build_object('secrets', coalesce(
    (select s.decrypted_secret::jsonb from vault.decrypted_secrets s where s.name = 'integration_' || i.provider), '{}'::jsonb))
  from public.integrations i
$$;

revoke execute on function public.integration_save(text, jsonb, jsonb, boolean, boolean, text, uuid) from public, anon, authenticated;
revoke execute on function public.integration_delete(text) from public, anon, authenticated;
revoke execute on function public.integrations_load() from public, anon, authenticated;
grant execute on function public.integration_save(text, jsonb, jsonb, boolean, boolean, text, uuid) to service_role;
grant execute on function public.integration_delete(text) to service_role;
grant execute on function public.integrations_load() to service_role;

-- Move keys that were saved in app_settings, then remove them from there.
do $$
declare rec record;
begin
  if to_regclass('public.app_settings') is null then return; end if;
  for rec in
    select key, value from public.app_settings
    where key in ('keycrm', 'nova_poshta') and nullif(value->>'api_key', '') is not null
  loop
    if not exists (select 1 from public.integrations where provider = rec.key) then
      perform public.integration_save(
        rec.key,
        jsonb_build_object('api_key', rec.value->>'api_key'),
        rec.value - 'api_key' - 'enabled',
        coalesce((rec.value->>'enabled')::boolean, false),
        true,
        'Перенесено зі старих налаштувань. Натисніть «Перевірити».'
      );
      update public.integrations set tested_at = null where provider = rec.key;
    end if;
  end loop;
  update public.app_settings set value = value - 'api_key' where value ? 'api_key';
end $$;

-- Held renewed Instagram tokens as plain text; new ones are kept in Vault with the other keys.
do $$ begin
  if to_regclass('public.integration_tokens') is not null then
    if not exists (select 1 from public.integration_tokens) then
      drop table public.integration_tokens;
    end if;
  end if;
end $$;

-- ── 3. Payments ─────────────────────────────────────────────────────────────

create table if not exists public.payments (
  -- Also the secret part of the customer's link: /pay/<id>.
  id             uuid primary key default gen_random_uuid(),
  -- A payment record outlives its order.
  lead_id        uuid references public.leads (id) on delete set null,
  order_number   text not null,
  purpose        text not null check (purpose in ('full', 'deposit', 'balance', 'custom')),
  amount_cents   integer not null check (amount_cents >= 100),
  status         text not null default 'pending' check (status in (
    'pending', 'processing', 'paid', 'partially_refunded', 'refunded', 'cancelled')),
  paid_cents     integer not null default 0 check (paid_cents >= 0),
  refunded_cents integer not null default 0 check (refunded_cents >= 0),
  paid_at        timestamptz,
  created_by     uuid references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists payments_lead_idx on public.payments (lead_id, created_at desc);
-- Two open links for one order would let a customer pay twice.
create unique index if not exists payments_one_open_per_lead
  on public.payments (lead_id) where status in ('pending', 'processing');

create table if not exists public.payment_attempts (
  -- Sent to the provider as the order reference.
  id                  uuid primary key default gen_random_uuid(),
  payment_id          uuid not null references public.payments (id) on delete cascade,
  provider            text not null check (provider in ('monobank', 'portmone')),
  external_id         text,
  page_url            text,
  amount_cents        integer not null check (amount_cents >= 100),
  status              text not null default 'created' check (status in (
    'created', 'processing', 'paid', 'refunded', 'failed', 'expired', 'cancelled')),
  paid_cents          integer not null default 0,
  refunded_cents      integer not null default 0,
  -- Receipt lines, sent again with a refund when the bank issues fiscal receipts.
  basket              jsonb not null default '[]',
  details             jsonb not null default '{}',
  provider_updated_at timestamptz,
  refund_claimed_at   timestamptz,
  expires_at          timestamptz not null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists payment_attempts_payment_idx on public.payment_attempts (payment_id, created_at desc);
create unique index if not exists payment_attempts_external_key
  on public.payment_attempts (provider, external_id) where external_id is not null;
-- Two quick clicks must not open two invoices.
create unique index if not exists payment_attempts_one_open
  on public.payment_attempts (payment_id) where status in ('created', 'processing');

alter table public.payments enable row level security;
alter table public.payment_attempts enable row level security;
-- No policies: staff and customers go through the apps' own checks.
revoke all on public.payments, public.payment_attempts from anon, authenticated;

-- Applies what the provider reports about one attempt: attempt, payment, order and a note in
-- the order chat change together or not at all. Safe to repeat and to receive out of order.
-- Paid and refunded amounts never go down.
create or replace function public.payment_apply_status(
  p_attempt_id uuid, p_status text, p_paid_cents integer, p_refunded_cents integer,
  p_provider_updated_at timestamptz default null, p_details jsonb default '{}'
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  a payment_attempts;
  p payments;
  v_paid integer;
  v_refunded integer;
  v_status text;
  v_delta integer;
  v_note text;
  v_message uuid;
begin
  -- Always the payment first, so parallel calls cannot block each other.
  select pay.* into p from payments pay
    join payment_attempts att on att.payment_id = pay.id where att.id = p_attempt_id
    for update of pay;
  if not found then return null; end if;
  select * into a from payment_attempts where id = p_attempt_id for update;

  if p_provider_updated_at is not null and a.provider_updated_at is not null
     and p_provider_updated_at < a.provider_updated_at then
    return jsonb_build_object('status', p.status, 'message_id', null);
  end if;

  update payment_attempts set
    status = case
      when greatest(paid_cents, p_paid_cents) = 0 then
        -- A closed attempt can still turn out to be paid, but it does not open again.
        case when status in ('failed', 'expired', 'cancelled') then status else p_status end
      when greatest(refunded_cents, p_refunded_cents) >= greatest(paid_cents, p_paid_cents) then 'refunded'
      else 'paid' end,
    paid_cents = greatest(paid_cents, p_paid_cents),
    refunded_cents = greatest(refunded_cents, p_refunded_cents),
    provider_updated_at = coalesce(p_provider_updated_at, provider_updated_at),
    details = details || coalesce(p_details, '{}'),
    updated_at = now()
  where id = p_attempt_id;

  select coalesce(sum(paid_cents), 0), coalesce(sum(refunded_cents), 0) into v_paid, v_refunded
    from payment_attempts where payment_id = p.id;

  v_status := case
    when v_paid > 0 and v_refunded >= v_paid then 'refunded'
    when v_refunded > 0 then 'partially_refunded'
    when v_paid >= p.amount_cents then 'paid'
    -- Less than asked for: stays open for a person to look at.
    when v_paid > 0 then 'processing'
    when p.status = 'cancelled' then 'cancelled'
    when exists (select 1 from payment_attempts where payment_id = p.id and status = 'processing') then 'processing'
    else 'pending' end;

  update payments set
    status = v_status, paid_cents = v_paid, refunded_cents = v_refunded,
    paid_at = case when v_paid > 0 then coalesce(paid_at, now()) end,
    updated_at = now()
  where id = p.id;

  v_delta := (v_paid - v_refunded) - (p.paid_cents - p.refunded_cents);
  if v_delta <> 0 and p.lead_id is not null then
    -- Added to the stored amount, so cash or bank transfers entered by hand are kept.
    update leads l set
      payment_amount_cents = greatest(0, l.payment_amount_cents + v_delta),
      payment_status = (case
        when greatest(0, l.payment_amount_cents + v_delta) = 0 then 'refunded'
        when greatest(0, l.payment_amount_cents + v_delta) >= coalesce(l.total_amount_cents, 0) then 'paid'
        else 'partial' end)::erp_payment_status
    where l.id = p.lead_id;

    v_note := (case when v_delta > 0 then '✅ Оплату карткою отримано: ' else '↩️ Кошти повернено на картку: ' end)
      || replace(trim(to_char(abs(v_delta) / 100.0, 'FM999999990.00')), '.', ',') || ' ₴';
    insert into messages (lead_id, body, sender, attachments, channel)
      values (p.lead_id, v_note, 'manager', '{}', 'web') returning id into v_message;
  end if;

  return jsonb_build_object('status', v_status, 'message_id', v_message);
end $$;

revoke execute on function public.payment_apply_status(uuid, text, integer, integer, timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.payment_apply_status(uuid, text, integer, integer, timestamptz, jsonb) to service_role;

commit;
