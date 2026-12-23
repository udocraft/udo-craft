import { live } from "@/lib/integrations/live";
import { createServiceClient } from "@/lib/supabase/service";
import { staffHasPermission } from "@/lib/authz/guard";
import { InboxError, sendManagerMessage } from "./deliver";
import { hashLinkToken } from "./links";
import { storeTelegramFile } from "./media";
import { filesOf, telegram, textOf, type TelegramMessage } from "./telegram-api";

const NOTE_PREFIX = "//";

async function botToken(): Promise<string> {
  const bot = await live("telegram_team");
  if (!bot) throw new Error("Team bot is not connected");
  return bot.secrets.bot_token;
}

const say = async (message: TelegramMessage, text: string) =>
  telegram(await botToken(), "sendMessage", {
    chat_id: message.chat.id,
    ...(message.message_thread_id ? { message_thread_id: message.message_thread_id } : {}),
    reply_parameters: { message_id: message.message_id, allow_sending_without_reply: true },
    text,
  });

/** Private chat: a manager links their Telegram account with a link made in the admin. */
async function linkStaff(message: TelegramMessage) {
  const token = message.text?.match(/^\/start\s+([\w-]{20,64})$/)?.[1];
  if (!token || !message.from) {
    return say(message, "Це бот команди U:DO. Щоб відповідати клієнтам, відкрийте Адмінка → Налаштування → Інтеграції → «Прив'язати мій Telegram».");
  }
  const db = createServiceClient();
  const { data: link } = await db
    .from("telegram_link_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("token_hash", hashLinkToken(token))
    .eq("purpose", "staff")
    .is("used_at", null)
    .gt("expires_at", new Date().toISOString())
    .select("user_id")
    .maybeSingle();
  if (!link) return say(message, "Посилання застаріле або вже використане. Створіть нове в адмінці.");

  const telegramId = String(message.from.id);
  // One person, one account: replace whatever either side was linked to before.
  await db.from("staff_telegram_accounts").delete().or(`telegram_id.eq.${telegramId},user_id.eq.${link.user_id}`);
  const { error } = await db.from("staff_telegram_accounts").insert({ telegram_id: telegramId, user_id: link.user_id });
  if (error) throw new Error(`Staff account not linked: ${error.message}`);
  return say(message, "✅ Готово. Тепер ваші відповіді в темах групи отримуватимуть клієнти.");
}

/** Group: a message in a client's topic goes to that client. */
async function replyToClient(message: TelegramMessage) {
  const files = filesOf(message);
  const body = textOf(message);
  if (!message.message_thread_id || !message.from || (!body && !files.length)) return;
  if (body.startsWith(NOTE_PREFIX)) return;

  const db = createServiceClient();
  const { data: conversation, error } = await db
    .from("conversations").select("id").eq("team_topic_id", message.message_thread_id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!conversation) return; // An ordinary topic of the team, not a client.

  const { data: account } = await db
    .from("staff_telegram_accounts").select("user_id").eq("telegram_id", String(message.from.id)).maybeSingle();
  const staff = account ? await staffHasPermission(account.user_id, "messages.manage") : null;
  if (!staff) {
    await say(message, "⚠️ Не надіслано клієнту: ваш Telegram не прив'язано до акаунта менеджера. Адмінка → Налаштування → Інтеграції.");
    return;
  }

  const { data: seen } = await db.from("messages").select("id").eq("team_message_id", message.message_id).maybeSingle();
  if (seen) return;

  const attachments: string[] = [];
  for (const file of files) {
    const url = await storeTelegramFile(await botToken(), file);
    if (!url) {
      await say(message, `⚠️ Не надіслано клієнту: файл ${file.name} не вдалося завантажити (ліміт 20 МБ).`);
      return;
    }
    attachments.push(url);
  }

  let result;
  try {
    result = await sendManagerMessage({
      conversationId: conversation.id,
      body,
      attachments,
      senderEmail: staff.email,
      teamMessageId: message.message_id,
    });
  } catch (err) {
    if (!(err instanceof InboxError) || err.status === 500) throw err;
    await say(message, `⚠️ Не надіслано клієнту: ${err.message}`);
    return;
  }
  if (!result) return;
  if (result.delivery_status === "failed") {
    await say(message, `⚠️ Не доставлено: ${result.delivery_error}\nПовторити можна в адмінці.`);
    return;
  }
  await telegram(await botToken(), "setMessageReaction", {
    chat_id: message.chat.id,
    message_id: message.message_id,
    reaction: [{ type: "emoji", emoji: "👍" }],
  });
}

export async function handleTeamMessage(message: TelegramMessage): Promise<void> {
  if (message.from?.is_bot) return;
  if (message.chat.type === "private") return void (await linkStaff(message));
  const teamChat = String((await live("telegram_team"))?.config.chat_id ?? "");
  if (!teamChat) {
    // First-time setup: the group's id has to go into the settings.
    if (message.text?.startsWith("/id")) await say(message, `ID групи: ${message.chat.id}\nВставте його в адмінці: Налаштування → Інтеграції → Telegram-бот команди.`);
    return;
  }
  if (String(message.chat.id) === teamChat) await replyToClient(message);
}
