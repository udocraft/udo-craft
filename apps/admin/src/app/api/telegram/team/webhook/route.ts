import { NextRequest } from "next/server";
import { handleTeamMessage } from "@/lib/inbox/team-bot";
import type { TelegramMessage } from "@/lib/inbox/telegram-api";
import { telegramWebhook } from "@/lib/inbox/webhook";

export const maxDuration = 60;

// POST /api/telegram/team/webhook — updates of the team bot.
export function POST(request: NextRequest) {
  return telegramWebhook(
    request,
    { token: process.env.TELEGRAM_TEAM_BOT_TOKEN, secret: process.env.TELEGRAM_TEAM_WEBHOOK_SECRET, name: "team-bot" },
    async (update) => {
      if (update.message) await handleTeamMessage(update.message as TelegramMessage);
    },
  );
}
