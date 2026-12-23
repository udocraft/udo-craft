import { createHash, randomBytes } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { TELEGRAM_BOT } from "@/lib/contacts";

const LIFETIME_MS = 30 * 24 * 60 * 60_000;

/**
 * One-time "track this order in Telegram" link, or null when the bot is not configured.
 * Whoever opens it sees the order and its chat, so call this only for the order's owner.
 * The bot (apps/admin/src/lib/inbox) looks the token up by its SHA-256 hash.
 */
export async function createOrderTelegramLink(leadId: string): Promise<string | null> {
  if (!TELEGRAM_BOT) return null;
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
  return `https://t.me/${TELEGRAM_BOT}?start=${token}`;
}
