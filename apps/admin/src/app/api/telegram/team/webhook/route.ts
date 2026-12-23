import { NextRequest } from "next/server";
import { handleTeamMessage } from "@/lib/inbox/team-bot";
import type { TelegramMessage } from "@/lib/inbox/telegram-api";
import { telegramWebhook } from "@/lib/inbox/webhook";
import { live } from "@/lib/integrations/live";

export const maxDuration = 60;

// POST /api/telegram/team/webhook — updates of the team bot.
export async function POST(request: NextRequest) {
  const bot = await live("telegram_team");
  return telegramWebhook(
    request,
    { token: bot?.secrets.bot_token, secret: bot?.secrets.webhook_secret, name: "team-bot" },
    async (update) => {
      if (update.message) await handleTeamMessage(update.message as TelegramMessage);
    },
  );
}
