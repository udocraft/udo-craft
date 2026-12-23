import { createHash, randomBytes } from "node:crypto";
import { getIntegration } from "@udo/shared/integrations";
import { createServiceClient } from "@/lib/supabase/service";
import { TELEGRAM_BOT } from "@/lib/contacts";

const LIFETIME_MS = 30 * 24 * 60 * 60_000;

/** Name of the client bot, without "@", or null when there is none. */
export async function telegramBotName(): Promise<string | null> {
  const bot = await getIntegration(createServiceClient(), "telegram_client");
  if (bot && !bot.enabled) return null;
  // This app may not have the bot's token in its own variables; the public name is enough here.
  return String(bot?.config.username ?? "").replace(/^@/, "") || TELEGRAM_BOT || null;
}

/**
 * One-time "track this order in Telegram" link, or null when the bot is not configured.
 * Whoever opens it sees the order and its chat, so call this only for the order's owner.
 * The bot (apps/admin/src/lib/inbox) looks the token up by its SHA-256 hash.
 */
export async function createOrderTelegramLink(leadId: string): Promise<string | null> {
  // An order must not fail because its Telegram link could not be made.
  const bot = await telegramBotName().catch(() => null);
  if (!bot) return null;
  const token = randomBytes(24).toString("base64url");
  const { error } = await createServiceClient().from("telegram_link_tokens").insert({
    purpose: "order",
    lead_id: leadId,
    token_hash: createHash("sha256").update(token).digest("hex"),
    expires_at: new Date(Date.now() + LIFETIME_MS).toISOString(),
  });
  if (error) {
    console.error("Telegram link not created:", error.message);
    return null;
  }
  return `https://t.me/${bot}?start=${token}`;
}
