import { live } from "@/lib/integrations/live";
import { createServiceClient } from "@/lib/supabase/service";
import { sendNewMessageNotification, type EmailAction } from "@/lib/email";
import { pickChannel, type Channel } from "./channel";
import { activeOrderId, identitiesOf, markClientMessagesRead, type Identity, type StoredMessage } from "./conversations";
import { sendInstagram } from "./instagram-api";
import { loadOwnFile } from "./media";
import { sendTelegramFile, telegram } from "./telegram-api";
import { byteLength, charLength, INSTAGRAM_TEXT_LIMIT, splitText, TELEGRAM_TEXT_LIMIT } from "./text";

type SendResult = { ok: true; externalId: string | null } | { ok: false; error: string };

const NOT_REAL_EMAIL = /(\.placeholder|\.invalid)$/i;
/** A send that has been running this long was cut off, so it may be tried again. */
const STUCK_AFTER_MS = 2 * 60_000;

async function sendTelegramPart(identity: Identity, part: { text: string } | { url: string }): Promise<SendResult> {
  const token = (await live("telegram_client"))?.secrets.bot_token;
  if (!token) return { ok: false, error: "Telegram-бота не підключено" };
  let res;
  if ("text" in part) {
    res = await telegram<{ message_id: number }>(token, "sendMessage", { chat_id: identity.external_id, text: part.text });
  } else {
    const file = await loadOwnFile(part.url);
    if (!file) return { ok: false, error: "Не вдалося прочитати файл" };
    res = await sendTelegramFile(token, { chat_id: identity.external_id }, file);
  }
  if (res.ok) return { ok: true, externalId: res.result ? `${identity.external_id}:out:${res.result.message_id}` : null };
  if (res.error_code === 403) {
    await createServiceClient()
      .from("conversation_identities")
      .update({ blocked_at: new Date().toISOString() })
      .eq("channel", "telegram")
      .eq("external_id", identity.external_id);
    return { ok: false, error: "Клієнт заблокував бота" };
  }
  return { ok: false, error: res.description ?? "Помилка Telegram" };
}

async function sendInstagramPart(identity: Identity, part: { text: string } | { url: string }): Promise<SendResult> {
  const res = await sendInstagram(identity.external_id, part, identity.last_inbound_at);
  if (res.ok) return { ok: true, externalId: res.data.message_id ?? null };
  const late = identity.last_inbound_at && Date.now() - Date.parse(identity.last_inbound_at) > 24 * 60 * 60_000;
  return { ok: false, error: late ? `Минуло понад 24 години від останнього повідомлення клієнта. ${res.error}` : res.error };
}

/** Sends a stored manager message, starting after the parts that already went out. */
async function deliver(message: StoredMessage, identity: Identity): Promise<StoredMessage> {
  const telegramChannel = identity.channel === "telegram";
  const parts = [
    ...(telegramChannel
      ? splitText(message.body, TELEGRAM_TEXT_LIMIT, charLength)
      : splitText(message.body, INSTAGRAM_TEXT_LIMIT, byteLength)
    ).map((text) => ({ text })),
    ...(message.attachments ?? []).map((url) => ({ url })),
  ];
  let done = message.delivered_parts;
  let externalId = message.external_id;
  let error: string | null = null;
  while (done < parts.length) {
    const res = telegramChannel ? await sendTelegramPart(identity, parts[done]) : await sendInstagramPart(identity, parts[done]);
    if (!res.ok) {
      error = res.error;
      break;
    }
    externalId ??= res.externalId;
    done += 1;
  }
  const update = {
    delivered_parts: done,
    external_id: externalId,
    delivery_status: error ? ("failed" as const) : ("sent" as const),
    delivery_error: error,
  };
  const { error: saveError } = await createServiceClient().from("messages").update(update).eq("id", message.id);
  if (saveError) {
    // An Instagram echo can store the same external id first. The delivery result still counts.
    await createServiceClient().from("messages").update({ ...update, external_id: message.external_id }).eq("id", message.id);
  }
  return { ...message, ...update };
}

async function notifyByEmail(leadId: string, body: string, action?: EmailAction) {
  const { data: lead } = await createServiceClient().from("leads").select("customer_data").eq("id", leadId).maybeSingle();
  const email = lead?.customer_data?.email;
  if (typeof email !== "string" || !email || NOT_REAL_EMAIL.test(email)) return;
  try {
    await sendNewMessageNotification({ to: email, name: lead?.customer_data?.name ?? "Клієнт", preview: body, leadId, action });
  } catch (err) {
    console.error("[inbox] email notification failed:", err);
  }
}

export class InboxError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

/** The one path for a manager's reply, from the admin or from the team's Telegram group. */
export async function sendManagerMessage(input: {
  conversationId?: string;
  leadId?: string;
  body: string;
  attachments: string[];
  senderEmail?: string | null;
  channel?: Channel;
  teamMessageId?: number;
  /** Main button of the email, when the message goes to a client who only has email. */
  emailAction?: EmailAction;
}): Promise<StoredMessage | null> {
  const db = createServiceClient();
  let conversationId = input.conversationId;
  if (input.leadId) {
    const { data: lead } = await db.from("leads").select("conversation_id").eq("id", input.leadId).maybeSingle();
    if (!lead) throw new InboxError(404, "Замовлення не знайдено");
    conversationId = lead.conversation_id ?? undefined;
  }
  if (!conversationId) throw new InboxError(404, "Розмову не знайдено");

  const [{ data: conversation }, identities] = await Promise.all([
    db.from("conversations").select("id, last_client_channel").eq("id", conversationId).maybeSingle(),
    identitiesOf(conversationId),
  ]);
  if (!conversation) throw new InboxError(404, "Розмову не знайдено");

  const channel = pickChannel(input.channel, conversation.last_client_channel, identities);
  const identity = identities.find((i) => i.channel === channel);
  if (channel !== "web" && !identity) throw new InboxError(400, "Клієнт не писав у цьому каналі");

  let leadId = input.leadId ?? null;
  if (!leadId) {
    // Website chats are per order: answer in the order the client last wrote about.
    const { data: last } = await db
      .from("messages").select("lead_id").eq("conversation_id", conversationId)
      .eq("sender", "client").not("lead_id", "is", null)
      .order("created_at", { ascending: false }).limit(1);
    leadId = (channel === "web" ? last?.[0]?.lead_id : null) ?? (await activeOrderId(conversationId)) ?? last?.[0]?.lead_id ?? null;
  }
  if (channel === "web" && !leadId) throw new InboxError(400, "Немає замовлення, у чат якого можна відповісти");

  const { data, error } = await db
    .from("messages")
    .insert({
      conversation_id: conversationId,
      lead_id: leadId,
      body: input.body,
      attachments: input.attachments,
      sender: "manager",
      sender_email: input.senderEmail ?? null,
      channel,
      delivery_status: identity ? "sending" : null,
      team_message_id: input.teamMessageId ?? null,
    })
    .select()
    .single();
  // Telegram repeated the team's message: it has been handled already.
  if (error?.code === "23505" && input.teamMessageId) return null;
  if (error) throw new InboxError(500, error.message);

  const message = data as StoredMessage;
  await markClientMessagesRead(conversationId);
  if (identity) return deliver(message, identity);
  await notifyByEmail(leadId!, input.body || "Надіслано файл", input.emailAction);
  return message;
}

/** Tries a failed message again. Only one attempt can run at a time. */
export async function retryMessage(messageId: string): Promise<StoredMessage> {
  const db = createServiceClient();
  const stuckBefore = new Date(Date.now() - STUCK_AFTER_MS).toISOString();
  const { data } = await db
    .from("messages")
    .update({ delivery_status: "sending", delivery_error: null })
    .eq("id", messageId)
    .eq("sender", "manager")
    .or(`delivery_status.eq.failed,and(delivery_status.eq.sending,created_at.lt.${stuckBefore})`)
    .select()
    .maybeSingle();
  if (!data) throw new InboxError(409, "Повідомлення вже надіслано або надсилається");
  const message = data as StoredMessage;
  const identity = (await identitiesOf(message.conversation_id!)).find((i) => i.channel === message.channel);
  if (!identity) throw new InboxError(400, "Клієнт більше не пов'язаний із цим каналом");
  return deliver(message, identity);
}
