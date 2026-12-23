import { NextRequest } from "next/server";
import { handleClientCallback, handleClientMessage, type CallbackQuery } from "@/lib/inbox/client-bot";
import type { TelegramMessage } from "@/lib/inbox/telegram-api";
import { telegramWebhook } from "@/lib/inbox/webhook";
import { live } from "@/lib/integrations/live";

export const maxDuration = 60;

// POST /api/telegram/webhook — updates of the client bot.
export async function POST(request: NextRequest) {
  const bot = await live("telegram_client");
  return telegramWebhook(
    request,
    { token: bot?.secrets.bot_token, secret: bot?.secrets.webhook_secret, name: "client-bot" },
    async (update) => {
      if (update.callback_query) await handleClientCallback(update.callback_query as CallbackQuery);
      else if (update.message) await handleClientMessage(update.message as TelegramMessage);
    },
  );
}
