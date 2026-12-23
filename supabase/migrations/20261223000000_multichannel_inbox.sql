-- Multichannel inbox: one conversation per client across the website, Telegram and Instagram.
--
-- Before this, a chat could only exist inside an order (messages.lead_id was required), so
-- every Telegram contact became a fake order. A conversation now owns the messages; an order
-- points at its conversation. Additive: existing orders and messages are kept and linked.

begin;

-- Used by the apps already, but missing from the earlier migrations.
alter table public.messages add column if not exists read_at timestamptz;

-- ── Tables ──────────────────────────────────────────────────────────────────

create table if not exists public.conversations (
  id                    uuid primary key default gen_random_uuid(),
  display_name          text,
  last_activity_at      timestamptz not null default now(),
  -- Channel of the client's latest message: replies go back there.
  last_client_channel   text,
  -- Topic in the team's Telegram group.
  team_topic_id         bigint,
  team_topic_claimed_at timestamptz,
  created_at            timestamptz not null default now()
);
create unique index if not exists conversations_team_topic_key on public.conversations (team_topic_id);
create index if not exists conversations_activity_idx on public.conversations (last_activity_at desc);

create table if not exists public.conversation_identities (
  channel         text not null check (channel in ('telegram', 'instagram')),
  external_id     text not null,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  username        text,
  last_inbound_at timestamptz,
  blocked_at      timestamptz,
  created_at      timestamptz not null default now(),
  primary key (channel, external_id)
);
create index if not exists conversation_identities_conversation_idx on public.conversation_identities (conversation_id);

-- One-time links: "track this order in Telegram" and "this is my staff account".
create table if not exists public.telegram_link_tokens (
  token_hash text primary key,
  purpose    text not null check (purpose in ('order', 'staff')),
  lead_id    uuid references public.leads (id) on delete cascade,
  user_id    uuid references auth.users (id) on delete cascade,
  expires_at timestamptz not null,
  used_at    timestamptz,
  created_at timestamptz not null default now(),
  check ((purpose = 'order' and lead_id is not null) or (purpose = 'staff' and user_id is not null))
);

create table if not exists public.staff_telegram_accounts (
  telegram_id text primary key,
  user_id     uuid not null unique references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- Access tokens that expire and are renewed by the server.
create table if not exists public.integration_tokens (
  provider     text primary key,
  access_token text not null,
  -- Hash of the environment value this token was renewed from, so a new value wins.
  seed_hash    text not null,
  expires_at   timestamptz,
  updated_at   timestamptz not null default now()
);

alter table public.conversations enable row level security;
alter table public.conversation_identities enable row level security;
alter table public.telegram_link_tokens enable row level security;
alter table public.staff_telegram_accounts enable row level security;
alter table public.integration_tokens enable row level security;

drop policy if exists "Staff read conversations" on public.conversations;
create policy "Staff read conversations" on public.conversations
  for select to authenticated using (public.is_staff_member());
drop policy if exists "Staff read conversation identities" on public.conversation_identities;
create policy "Staff read conversation identities" on public.conversation_identities
  for select to authenticated using (public.is_staff_member());

-- No policies on these three: only the server (service role) may use them.
revoke all on public.telegram_link_tokens, public.staff_telegram_accounts, public.integration_tokens from anon, authenticated;

-- ── Columns on existing tables ──────────────────────────────────────────────

alter table public.leads add column if not exists conversation_id uuid;

alter table public.messages alter column lead_id drop not null;
alter table public.messages
  add column if not exists conversation_id uuid,
  add column if not exists external_id     text,
  add column if not exists delivery_status text,
  add column if not exists delivery_error  text,
  add column if not exists delivered_parts integer not null default 0,
  add column if not exists team_message_id bigint;

-- ── Functions ───────────────────────────────────────────────────────────────

-- Finds or creates the conversation of a Telegram or Instagram account.
create or replace function public.resolve_conversation(
  p_channel text, p_external_id text, p_name text default null, p_username text default null
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id uuid;
  v_new uuid;
begin
  select conversation_id into v_id from conversation_identities
    where channel = p_channel and external_id = p_external_id;

  if v_id is null then
    insert into conversations (display_name) values (nullif(trim(p_name), '')) returning id into v_new;
    insert into conversation_identities (channel, external_id, conversation_id, username)
      values (p_channel, p_external_id, v_new, p_username)
      on conflict (channel, external_id) do nothing
      returning conversation_id into v_id;
    if v_id is null then
      -- Another request created it first.
      delete from conversations where id = v_new;
      select conversation_id into v_id from conversation_identities
        where channel = p_channel and external_id = p_external_id;
    end if;
    return v_id;
  end if;

  if p_username is not null then
    update conversation_identities set username = p_username
      where channel = p_channel and external_id = p_external_id and username is distinct from p_username;
  end if;
  if nullif(trim(p_name), '') is not null then
    update conversations set display_name = trim(p_name) where id = v_id and display_name is null;
  end if;
  return v_id;
end $$;

-- Uses a one-time order link: attaches the order (and its chat) to a Telegram account.
-- Returns the order id, or null when the link is unknown, expired or used by someone else.
create or replace function public.link_order_to_telegram(
  p_token_hash text, p_chat_id text, p_name text default null, p_username text default null
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_lead uuid;
  v_source uuid;
  v_target uuid;
  v_source_topic bigint;
begin
  update telegram_link_tokens set used_at = now()
    where token_hash = p_token_hash and purpose = 'order' and used_at is null and expires_at > now()
    returning lead_id into v_lead;

  if v_lead is null then
    -- The same person opening the same link again is not an error.
    select t.lead_id into v_lead
      from telegram_link_tokens t
      join leads l on l.id = t.lead_id
      join conversation_identities i
        on i.conversation_id = l.conversation_id and i.channel = 'telegram' and i.external_id = p_chat_id
      where t.token_hash = p_token_hash and t.purpose = 'order';
    return v_lead;
  end if;

  v_target := resolve_conversation('telegram', p_chat_id, p_name, p_username);
  select conversation_id into v_source from leads where id = v_lead for update;

  if v_source is distinct from v_target then
    if v_source is null or exists (
      select 1 from conversation_identities where conversation_id = v_source and channel = 'telegram'
    ) then
      -- The order belonged to another Telegram account: move this order only, never the
      -- other person's chat or their other orders.
      update messages set conversation_id = v_target where lead_id = v_lead;
      update leads set conversation_id = v_target where id = v_lead;
    else
      update messages set conversation_id = v_target where conversation_id = v_source;
      update leads set conversation_id = v_target where conversation_id = v_source;
      update conversation_identities set conversation_id = v_target where conversation_id = v_source;
      delete from conversations where id = v_source returning team_topic_id into v_source_topic;
      update conversations set team_topic_id = coalesce(team_topic_id, v_source_topic) where id = v_target;
    end if;
  end if;

  update conversations set last_client_channel = 'telegram', last_activity_at = now() where id = v_target;
  return v_lead;
end $$;

-- Inbox page: newest first, with accounts, orders, last message and unread count.
create or replace function public.inbox_conversations(
  p_limit integer default 100, p_before timestamptz default null,
  p_channel text default null, p_query text default null, p_id uuid default null
) returns setof jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'id', c.id,
    'display_name', c.display_name,
    'last_activity_at', c.last_activity_at,
    'last_client_channel', c.last_client_channel,
    'identities', coalesce((
      select jsonb_agg(jsonb_build_object(
        'channel', i.channel, 'username', i.username,
        'last_inbound_at', i.last_inbound_at, 'blocked_at', i.blocked_at) order by i.created_at)
      from conversation_identities i where i.conversation_id = c.id), '[]'::jsonb),
    'orders', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id, 'status', l.status, 'customer_data', l.customer_data, 'notes', l.notes,
        'total_amount_cents', l.total_amount_cents, 'created_at', l.created_at) order by l.created_at desc)
      from leads l where l.conversation_id = c.id), '[]'::jsonb),
    'last_message', (
      select jsonb_build_object('id', m.id, 'body', m.body, 'sender', m.sender, 'channel', m.channel,
        'attachments', m.attachments, 'created_at', m.created_at)
      from messages m where m.conversation_id = c.id order by m.created_at desc limit 1),
    'unread', (
      select count(*) from messages m
      where m.conversation_id = c.id and m.sender = 'client' and m.read_at is null)
  )
  from conversations c
  where (p_id is null or c.id = p_id)
    and (p_before is null or c.last_activity_at < p_before)
    and (p_channel is null
      or (p_channel <> 'web' and exists (
        select 1 from conversation_identities i where i.conversation_id = c.id and i.channel = p_channel))
      or (p_channel = 'web' and not exists (
        select 1 from conversation_identities i where i.conversation_id = c.id)))
    and (nullif(trim(p_query), '') is null
      or strpos(lower(coalesce(c.display_name, '')), lower(trim(p_query))) > 0
      or exists (
        select 1 from conversation_identities i
        where i.conversation_id = c.id and strpos(lower(coalesce(i.username, '')), lower(trim(p_query))) > 0)
      or exists (
        select 1 from leads l
        where l.conversation_id = c.id and strpos(lower(concat_ws(' ',
          l.customer_data->>'name', l.customer_data->>'email',
          l.customer_data->>'phone', l.customer_data->>'company')), lower(trim(p_query))) > 0))
  order by c.last_activity_at desc
  limit least(greatest(p_limit, 1), 200)
$$;

revoke execute on function public.resolve_conversation(text, text, text, text) from public, anon, authenticated;
revoke execute on function public.link_order_to_telegram(text, text, text, text) from public, anon, authenticated;
revoke execute on function public.inbox_conversations(integer, timestamptz, text, text, uuid) from public, anon, authenticated;
grant execute on function public.resolve_conversation(text, text, text, text) to service_role;
grant execute on function public.link_order_to_telegram(text, text, text, text) to service_role;
grant execute on function public.inbox_conversations(integer, timestamptz, text, text, uuid) to service_role;

-- ── Backfill ────────────────────────────────────────────────────────────────

-- Keep updated_at as it is on existing orders.
alter table public.leads disable trigger user;

do $$
declare rec record;
begin
  for rec in
    select tg_chat_id, min(customer_data->>'name') as name, max(created_at) as at
    from public.leads where conversation_id is null and nullif(tg_chat_id, '') is not null
    group by tg_chat_id
  loop
    update public.leads
      set conversation_id = public.resolve_conversation('telegram', rec.tg_chat_id, rec.name, null)
      where tg_chat_id = rec.tg_chat_id and conversation_id is null;
  end loop;
end $$;

update public.leads set conversation_id = gen_random_uuid() where conversation_id is null;
insert into public.conversations (id, display_name)
  select l.conversation_id, nullif(trim(l.customer_data->>'name'), '')
  from public.leads l
  where not exists (select 1 from public.conversations c where c.id = l.conversation_id);

alter table public.leads enable trigger user;

update public.messages m set conversation_id = l.conversation_id
  from public.leads l where l.id = m.lead_id and m.conversation_id is null;

update public.conversations c set
  last_activity_at = greatest(
    (select max(l.created_at) from public.leads l where l.conversation_id = c.id),
    (select max(m.created_at) from public.messages m where m.conversation_id = c.id)),
  last_client_channel = (
    select coalesce(m.channel, 'web') from public.messages m
    where m.conversation_id = c.id and m.sender = 'client' order by m.created_at desc limit 1)
where exists (select 1 from public.leads l where l.conversation_id = c.id);

update public.conversation_identities i set last_inbound_at = (
  select max(m.created_at) from public.messages m
  where m.conversation_id = i.conversation_id and m.sender = 'client' and m.channel = i.channel);

-- ── Constraints and indexes ─────────────────────────────────────────────────

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'leads_conversation_id_fkey') then
    alter table public.leads add constraint leads_conversation_id_fkey
      foreign key (conversation_id) references public.conversations (id) on delete set null;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'messages_conversation_id_fkey') then
    alter table public.messages add constraint messages_conversation_id_fkey
      foreign key (conversation_id) references public.conversations (id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'messages_belong_somewhere') then
    -- "not valid": production has old messages without an order. They stay; new rows are checked.
    alter table public.messages add constraint messages_belong_somewhere
      check (lead_id is not null or conversation_id is not null) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'messages_delivery_status_check') then
    alter table public.messages add constraint messages_delivery_status_check
      check (delivery_status in ('sending', 'sent', 'failed'));
  end if;
end $$;

create index if not exists leads_conversation_idx on public.leads (conversation_id);
create index if not exists messages_conversation_idx on public.messages (conversation_id, created_at desc);
-- Telegram and Meta repeat webhooks; the same message is stored once.
create unique index if not exists messages_external_key on public.messages (channel, external_id) where external_id is not null;
create unique index if not exists messages_team_message_key on public.messages (team_message_id) where team_message_id is not null;

-- ── Triggers ────────────────────────────────────────────────────────────────

create or replace function public.leads_set_conversation() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.conversation_id is null then
    if nullif(new.tg_chat_id, '') is not null then
      new.conversation_id := resolve_conversation('telegram', new.tg_chat_id, new.customer_data->>'name', null);
    else
      insert into conversations (display_name, last_activity_at)
        values (nullif(trim(new.customer_data->>'name'), ''), coalesce(new.created_at, now()))
        returning id into new.conversation_id;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists leads_set_conversation on public.leads;
create trigger leads_set_conversation before insert on public.leads
  for each row execute function public.leads_set_conversation();

create or replace function public.messages_set_conversation() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- Customers insert through RLS with their own session. They may not pretend a message came
  -- from another channel or place it in a conversation of their choice.
  if auth.role() = 'authenticated' and not public.is_staff_member() then
    new.channel := 'web';
    new.conversation_id := null;
    new.external_id := null;
    new.delivery_status := null;
    new.delivery_error := null;
    new.delivered_parts := 0;
    new.team_message_id := null;
    new.read_at := null;
  end if;
  if new.lead_id is not null then
    select conversation_id into new.conversation_id from leads where id = new.lead_id;
  end if;
  return new;
end $$;

drop trigger if exists messages_set_conversation on public.messages;
create trigger messages_set_conversation before insert on public.messages
  for each row execute function public.messages_set_conversation();

create or replace function public.messages_touch_conversation() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update conversations set
    last_activity_at = greatest(last_activity_at, new.created_at),
    last_client_channel = case when new.sender = 'client' then coalesce(new.channel, 'web') else last_client_channel end
  where id = new.conversation_id;
  return null;
end $$;

drop trigger if exists messages_touch_conversation on public.messages;
create trigger messages_touch_conversation after insert on public.messages
  for each row execute function public.messages_touch_conversation();

-- Deleting an order removes its website chat, as before, but must not cut messages out of
-- the client's Telegram or Instagram history.
create or replace function public.leads_keep_channel_messages() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update messages set lead_id = null
    where lead_id = old.id and channel in ('telegram', 'instagram') and conversation_id is not null;
  return old;
end $$;

drop trigger if exists leads_keep_channel_messages on public.leads;
create trigger leads_keep_channel_messages before delete on public.leads
  for each row execute function public.leads_keep_channel_messages();

create or replace function public.leads_drop_empty_conversation() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from conversations c where c.id = old.conversation_id
    and not exists (select 1 from leads where conversation_id = c.id)
    and not exists (select 1 from messages where conversation_id = c.id)
    and not exists (select 1 from conversation_identities where conversation_id = c.id);
  return null;
end $$;

-- "zz": after the foreign key actions have removed the order's messages.
drop trigger if exists zz_leads_drop_empty_conversation on public.leads;
create trigger zz_leads_drop_empty_conversation after delete on public.leads
  for each row execute function public.leads_drop_empty_conversation();

commit;
