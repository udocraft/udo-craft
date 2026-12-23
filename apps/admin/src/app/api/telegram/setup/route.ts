import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/authz/guard";
import { subscribeInstagram } from "@/lib/inbox/instagram-api";
import { telegram } from "@/lib/inbox/telegram-api";

interface WebhookInfo {
  url?: string;
  pending_update_count?: number;
  last_error_message?: string;
}

const CLIENT_COMMANDS = [
  { command: "order", description: "Мої замовлення" },
  { command: "catalog", description: "Каталог товарів" },
  { command: "contact", description: "Написати менеджеру" },
  { command: "menu", description: "Головне меню" },
];

// On Telegram Serverless the platform owns the webhook. Setting ours would switch the bots off there.
const onServerless = () => process.env.TELEGRAM_SERVERLESS === "true";

async function registerBot(token: string | undefined, secret: string | undefined, path: string, updates: string[]) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!token || !secret || !appUrl) return { ok: false, detail: "Не налаштовано" };
  if (!onServerless()) {
    const set = await telegram(token, "setWebhook", { url: `${appUrl}${path}`, secret_token: secret, allowed_updates: updates });
    if (!set.ok) return { ok: false, detail: set.description ?? "Помилка Telegram" };
  }
  const info = await telegram<WebhookInfo>(token, "getWebhookInfo", {});
  const error = info.result?.last_error_message;
  return { ok: !!info.result?.url && !error, detail: error ?? (info.result?.url ? "Підключено" : "Вебхук не встановлено") };
}

// POST /api/telegram/setup — connects the client bot, the team bot and Instagram. Safe to repeat.
export async function POST() {
  const authz = await requireAdminPermission("system.health");
  if (!authz.ok) return authz.response;

  const clientToken = process.env.TELEGRAM_BOT_TOKEN;
  const [client, team, instagram] = await Promise.all([
    registerBot(clientToken, process.env.TELEGRAM_WEBHOOK_SECRET, "/api/telegram/webhook", ["message", "callback_query"]),
    registerBot(process.env.TELEGRAM_TEAM_BOT_TOKEN, process.env.TELEGRAM_TEAM_WEBHOOK_SECRET, "/api/telegram/team/webhook", ["message"]),
    process.env.INSTAGRAM_ACCESS_TOKEN
      ? subscribeInstagram().then((r) => (r.ok ? { ok: true, detail: "Підключено" } : { ok: false, detail: r.error }))
      : { ok: false, detail: "Не налаштовано" },
    clientToken ? telegram(clientToken, "setMyCommands", { commands: CLIENT_COMMANDS }) : null,
  ]);
  return NextResponse.json({ client, team, instagram });
}
