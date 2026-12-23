import { createHash, randomBytes } from "node:crypto";
import { live } from "@/lib/integrations/live";
import { createServiceClient } from "@/lib/supabase/service";

export const hashLinkToken = (token: string) => createHash("sha256").update(token).digest("hex");

type LinkTarget = { purpose: "order"; lead_id: string } | { purpose: "staff"; user_id: string };

/** One-time t.me link. Only the hash is stored, so the database never holds a usable link. */
export async function createTelegramLink(target: LinkTarget): Promise<string | null> {
  const integration = await live(target.purpose === "staff" ? "telegram_team" : "telegram_client");
  const bot = String(integration?.config.username ?? "");
  if (!bot) return null;
  const token = randomBytes(24).toString("base64url");
  const lifetime = target.purpose === "staff" ? 15 * 60_000 : 30 * 24 * 60 * 60_000;
  const { error } = await createServiceClient().from("telegram_link_tokens").insert({
    ...target,
    token_hash: hashLinkToken(token),
    expires_at: new Date(Date.now() + lifetime).toISOString(),
  });
  if (error) {
    console.error("[inbox] link not created:", error.message);
    return null;
  }
  return `https://t.me/${bot.replace(/^@/, "")}?start=${token}`;
}
