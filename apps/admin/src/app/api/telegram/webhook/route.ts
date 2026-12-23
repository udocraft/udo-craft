import { NextRequest } from "next/server";
import { handleClientCallback, handleClientMessage, type CallbackQuery } from "@/lib/inbox/client-bot";
import type { TelegramMessage } from "@/lib/inbox/telegram-api";
import { telegramWebhook } from "@/lib/inbox/webhook";

export const maxDuration = 60;

// POST /api/telegram/webhook — updates of the client bot.
export function POST(request: NextRequest) {
  return telegramWebhook(
    request,
    { token: process.env.TELEGRAM_BOT_TOKEN, secret: process.env.TELEGRAM_WEBHOOK_SECRET, name: "client-bot" },
    async (update) => {
      if (update.callback_query) await handleClientCallback(update.callback_query as CallbackQuery);
      else if (update.message) await handleClientMessage(update.message as TelegramMessage);
    },
  );
}
