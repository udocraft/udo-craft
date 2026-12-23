import { LEAD_STATUS_LABELS, type LeadStatusValue } from "@udo/shared";
import { live } from "@/lib/integrations/live";
import { createServiceClient } from "@/lib/supabase/service";
import { recordChannelMessage, resolveConversation } from "./conversations";
import { hashLinkToken } from "./links";
import { storeTelegramFile } from "./media";
import { orderNumber } from "./order-status";
import { mirrorToTeam } from "./team";
import { displayName, filesOf, telegram, textOf, type TelegramMessage, type TelegramUser } from "./telegram-api";
import { escapeHtml } from "./text";

const CATALOG_PAGE = 5;
const LINK_TOKEN = /^[\w-]{20,64}$/;
const STATUS_ICON: Record<string, string> = { new: "🆕", in_progress: "🔄", production: "🏭", completed: "✅", archived: "📦" };

export interface CallbackQuery {
  id: string;
  data?: string;
  from: TelegramUser;
  message?: { chat: { id: number; type: string } };
}

type Button = { text: string; callback_data: string } | { text: string; url: string };

const siteUrl = () => (process.env.NEXT_PUBLIC_CLIENT_URL ?? "https://u-do-craft.store").replace(/\/$/, "");
const uah = (cents: number | null) => `₴${((cents ?? 0) / 100).toFixed(0)}`;

async function botToken(): Promise<string> {
  const bot = await live("telegram_client");
  if (!bot) throw new Error("Client bot is not connected");
  return bot.secrets.bot_token;
}

async function send(chatId: string, text: string, buttons?: Button[][]) {
  return telegram(await botToken(), "sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(buttons ? { reply_markup: { inline_keyboard: buttons } } : {}),
  });
}

function mainMenu(): Button[][] {
  const miniApp = process.env.TELEGRAM_MINI_APP_URL;
  return [
    [{ text: "📦 Мої замовлення", callback_data: "order_status" }],
    [{ text: "🛍 Каталог товарів", callback_data: "catalog" }],
    [{ text: "💬 Написати менеджеру", callback_data: "contact_manager" }],
    [miniApp ? { text: "⚡ Mini App", url: miniApp } : { text: "🌐 Сайт", url: siteUrl() }],
  ];
}

const BACK: Button[] = [{ text: "🔙 Головне меню", callback_data: "back_main" }];

const showMenu = (chatId: string) =>
  send(chatId, "👋 Привіт! Я бот <b>U:DO</b> — виробництво мерчу та корпоративного одягу.\n\nОберіть дію або просто напишіть повідомлення менеджеру.", mainMenu());

const showContact = (chatId: string) =>
  send(chatId, "✍️ Напишіть ваше запитання просто в цей чат. Менеджер відповість тут.\n\n<i>Можна надсилати фото та файли до 20 МБ.</i>");

async function showCatalog(chatId: string, page: number) {
  const { data, count, error } = await createServiceClient()
    .from("products")
    .select("name, slug, base_price_cents", { count: "exact" })
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .range(page * CATALOG_PAGE, (page + 1) * CATALOG_PAGE - 1);
  if (error) console.error("[client-bot] catalogue:", error.message);
  if (!data?.length) return send(chatId, "Наразі не вдалося показати товари.", [[{ text: "🌐 Сайт", url: siteUrl() }], BACK]);

  const pages = Math.ceil((count ?? 0) / CATALOG_PAGE);
  const buttons: Button[][] = data.map((p) => [
    { text: `${p.name} — ${uah(p.base_price_cents)}`, url: `${siteUrl()}/products/${encodeURIComponent(p.slug)}` },
  ]);
  const nav: Button[] = [];
  if (page > 0) nav.push({ text: "⬅️ Назад", callback_data: `catalog_page_${page - 1}` });
  if (page < pages - 1) nav.push({ text: "Далі ➡️", callback_data: `catalog_page_${page + 1}` });
  if (nav.length) buttons.push(nav);
  return send(chatId, `🛍 <b>Каталог товарів</b>\nСторінка ${page + 1} з ${pages}`, [...buttons, BACK]);
}

interface OrderRow {
  id: string;
  status: LeadStatusValue;
  total_amount_cents: number | null;
  created_at: string;
  order_items: { id: string }[];
}

const orderLine = (o: OrderRow) =>
  [
    `${STATUS_ICON[o.status] ?? "📄"} <b>№ ${orderNumber(o.id)}</b> — ${LEAD_STATUS_LABELS[o.status] ?? o.status}`,
    `💰 ${o.total_amount_cents ? uah(o.total_amount_cents) : "ціну уточнює менеджер"}   📅 ${new Date(o.created_at).toLocaleDateString("uk-UA", { timeZone: "Europe/Kyiv" })}`,
  ].join("\n");

async function showOrders(chatId: string) {
  const db = createServiceClient();
  // Only looks the chat up: asking for orders must not open an empty conversation in the inbox.
  const { data: account, error: accountError } = await db
    .from("conversation_identities").select("conversation_id")
    .eq("channel", "telegram").eq("external_id", chatId).maybeSingle();
  if (accountError) throw new Error(accountError.message);
  const { data, error } = !account ? { data: [], error: null } : await db
    .from("leads")
    .select("id, status, total_amount_cents, created_at, order_items!order_items_lead_id_fkey(id)")
    .eq("conversation_id", account.conversation_id)
    .neq("status", "draft")
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) {
    console.error("[client-bot] orders:", error.message);
    return send(chatId, "Не вдалося завантажити замовлення. Спробуйте ще раз за хвилину.", [BACK]);
  }
  // The old bot saved every chat as an empty order; those are not orders.
  const orders = ((data ?? []) as OrderRow[]).filter((o) => o.order_items.length > 0 || (o.total_amount_cents ?? 0) > 0).slice(0, 5);
  if (!orders.length) {
    return send(
      chatId,
      "📦 Тут поки немає ваших замовлень.\n\nЗамовляли на сайті? Відкрийте замовлення в кабінеті та натисніть «Стежити в Telegram».",
      [[{ text: "Відкрити кабінет", url: `${siteUrl()}/cabinet` }], BACK],
    );
  }
  return send(chatId, `📦 <b>Ваші замовлення</b>\n\n${orders.map(orderLine).join("\n\n")}`, [BACK]);
}

async function linkOrder(chatId: string, from: TelegramUser | undefined, token: string) {
  const { data: leadId, error } = await createServiceClient().rpc("link_order_to_telegram", {
    p_token_hash: hashLinkToken(token),
    p_chat_id: chatId,
    p_name: displayName(from),
    p_username: from?.username ?? null,
  });
  if (error) throw new Error(`Order not linked: ${error.message}`);
  if (!leadId) {
    return send(chatId, "Це посилання вже використане або застаріле. Відкрийте замовлення в кабінеті та створіть нове.", [
      [{ text: "Відкрити кабінет", url: `${siteUrl()}/cabinet` }],
      BACK,
    ]);
  }
  return send(chatId, `✅ Замовлення № ${orderNumber(leadId)} підключено.\n\nЯ повідомлю, коли зміниться статус. Питання менеджеру пишіть просто сюди.`, mainMenu());
}

/** Rejects when something could not be saved, so Telegram sends the update again. */
export async function handleClientMessage(message: TelegramMessage): Promise<void> {
  // The bot talks to clients one to one. In a group it would leak orders to everyone there.
  if (message.chat.type !== "private" || message.from?.is_bot) return;
  const chatId = String(message.chat.id);
  const { from } = message;

  const command = message.text?.match(/^\/(\w+)(?:@\w+)?(?:\s+(\S+))?/);
  if (command) {
    const [, name, argument] = command;
    if (name === "start" && argument && LINK_TOKEN.test(argument)) return void (await linkOrder(chatId, from, argument));
    if (name === "start" || name === "menu" || name === "help") return void (await showMenu(chatId));
    if (name === "order") return void (await showOrders(chatId));
    if (name === "catalog") return void (await showCatalog(chatId, 0));
    if (name === "contact") return void (await showContact(chatId));
  }

  const files = filesOf(message);
  let body = textOf(message);
  if (!body && !files.length) return;

  const attachments: string[] = [];
  for (const file of files) {
    const url = await storeTelegramFile(await botToken(), file);
    if (url) attachments.push(url);
    else {
      body = `${body}\n[Файл не збережено: ${file.name}]`.trim();
      await send(chatId, `⚠️ Не вдалося прийняти файл <b>${escapeHtml(file.name)}</b>. Можна надсилати файли до 20 МБ.`);
    }
  }

  const conversationId = await resolveConversation("telegram", chatId, displayName(from), from?.username);
  const { count } = await createServiceClient()
    .from("messages").select("id", { count: "exact", head: true })
    .eq("conversation_id", conversationId).eq("sender", "client").eq("channel", "telegram");
  const stored = await recordChannelMessage({
    conversationId,
    channel: "telegram",
    accountId: chatId,
    externalId: `${chatId}:${message.message_id}`,
    sender: "client",
    body,
    attachments,
  });
  if (!stored) return;
  await mirrorToTeam(stored);
  if (!count) await send(chatId, "✅ Дякуємо! Менеджер відповість у цьому чаті. Можете дописувати деталі.");
}

export async function handleClientCallback(query: CallbackQuery): Promise<void> {
  await telegram(await botToken(), "answerCallbackQuery", { callback_query_id: query.id });
  if (query.message?.chat.type !== "private") return;
  const chatId = String(query.message.chat.id);
  const page = query.data?.match(/^catalog_page_(\d{1,4})$/);
  if (page) return void (await showCatalog(chatId, Number(page[1])));
  if (query.data === "catalog") return void (await showCatalog(chatId, 0));
  if (query.data === "order_status") return void (await showOrders(chatId));
  if (query.data === "contact_manager") return void (await showContact(chatId));
  await showMenu(chatId);
}
