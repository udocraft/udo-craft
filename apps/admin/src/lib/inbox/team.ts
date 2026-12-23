import { live } from "@/lib/integrations/live";
import { createServiceClient } from "@/lib/supabase/service";
import { identitiesOf, type StoredMessage } from "./conversations";
import { loadOwnFile } from "./media";
import { sendTelegramFile, telegram } from "./telegram-api";
import { fileNameFromUrl, splitText, TELEGRAM_TEXT_LIMIT } from "./text";

const CLAIM_MS = 30_000;
const CHANNEL_LABEL: Record<string, string> = { telegram: "Telegram", instagram: "Instagram", web: "Сайт", email: "Email" };

async function teamConfig(): Promise<{ token: string; chatId: string } | null> {
  const bot = await live("telegram_team");
  const chatId = String(bot?.config.chat_id ?? "");
  return bot && chatId ? { token: bot.secrets.bot_token, chatId } : null;
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function readTopic(conversationId: string): Promise<number | null> {
  const { data } = await createServiceClient().from("conversations").select("team_topic_id").eq("id", conversationId).maybeSingle();
  return data?.team_topic_id ?? null;
}

/** The client's topic in the team group. Two messages at once must not open two topics. */
async function ensureTopic(conversationId: string): Promise<number | null> {
  const config = await teamConfig();
  if (!config) return null;
  const db = createServiceClient();
  const existing = await readTopic(conversationId);
  if (existing) return existing;

  const { data: claimed } = await db
    .from("conversations")
    .update({ team_topic_claimed_at: new Date().toISOString() })
    .eq("id", conversationId)
    .is("team_topic_id", null)
    .or(`team_topic_claimed_at.is.null,team_topic_claimed_at.lt.${new Date(Date.now() - CLAIM_MS).toISOString()}`)
    .select("display_name")
    .maybeSingle();
  if (!claimed) {
    for (let i = 0; i < 8; i++) {
      await pause(500);
      const topic = await readTopic(conversationId);
      if (topic) return topic;
    }
    return null;
  }

  const identities = await identitiesOf(conversationId);
  const username = identities.find((i) => i.username)?.username;
  const channel = CHANNEL_LABEL[identities[0]?.channel ?? "web"];
  const name = claimed.display_name || (username ? `@${username}` : "Клієнт");
  const created = await telegram<{ message_thread_id: number }>(config.token, "createForumTopic", {
    chat_id: config.chatId,
    name: `${name} · ${channel}`.slice(0, 128),
  });
  if (!created.ok || !created.result) {
    console.error("[inbox] team topic not created:", created.description);
    await db.from("conversations").update({ team_topic_claimed_at: null }).eq("id", conversationId);
    return null;
  }
  const topicId = created.result.message_thread_id;
  await db.from("conversations").update({ team_topic_id: topicId }).eq("id", conversationId);

  const adminUrl = process.env.NEXT_PUBLIC_APP_URL;
  await telegram(config.token, "sendMessage", {
    chat_id: config.chatId,
    message_thread_id: topicId,
    text: [
      `${name}${username ? ` (@${username})` : ""} · ${channel}`,
      adminUrl ? `${adminUrl}/messages?conversationId=${conversationId}` : "",
      "",
      "Відповідь у цій темі отримає клієнт. Почніть повідомлення з // щоб написати лише команді.",
    ].join("\n"),
    link_preview_options: { is_disabled: true },
  });
  return topicId;
}

const topicIsGone = (description?: string) => /thread not found|topic_deleted|topic_id_invalid/i.test(description ?? "");

/** Shows a message in the client's topic. Never throws: the message itself is already stored. */
export async function mirrorToTeam(message: StoredMessage): Promise<void> {
  if (message.team_message_id || !message.conversation_id) return;
  try {
    const config = await teamConfig();
    if (!config) return;
    const label = CHANNEL_LABEL[message.channel ?? "web"] ?? message.channel;
    const heading = message.sender === "client" ? `👤 ${label}` : `💬 ${message.sender_email ?? "Менеджер"} → ${label}`;
    const failed = message.delivery_status === "failed" ? `\n⚠️ Не доставлено: ${message.delivery_error}` : "";
    const parts = splitText(`${heading}\n${message.body}${failed}`, TELEGRAM_TEXT_LIMIT);

    let topicId = await ensureTopic(message.conversation_id);
    if (!topicId) return;
    const send = (text: string) =>
      telegram<{ message_id: number }>(config.token, "sendMessage", { chat_id: config.chatId, message_thread_id: topicId, text });

    let first = await send(parts[0]);
    if (!first.ok && topicIsGone(first.description)) {
      // Someone deleted the topic: open a new one.
      await createServiceClient()
        .from("conversations").update({ team_topic_id: null, team_topic_claimed_at: null })
        .eq("id", message.conversation_id).eq("team_topic_id", topicId);
      topicId = await ensureTopic(message.conversation_id);
      if (!topicId) return;
      first = await send(parts[0]);
    }
    if (!first.ok) {
      console.error("[inbox] not shown to the team:", first.description);
      return;
    }
    if (first.result) {
      await createServiceClient().from("messages").update({ team_message_id: first.result.message_id }).eq("id", message.id);
    }
    for (const part of parts.slice(1)) await send(part);
    for (const url of message.attachments ?? []) {
      const file = await loadOwnFile(url);
      const sent = file ? await sendTelegramFile(config.token, { chat_id: config.chatId, message_thread_id: topicId }, file) : null;
      if (!sent?.ok) await send(`📎 ${fileNameFromUrl(url)}\n${url}`);
    }
  } catch (err) {
    console.error("[inbox] team mirror failed:", err instanceof Error ? err.message : "unknown error");
  }
}
