import { NextRequest, NextResponse } from "next/server";
import { secretsMatch, webhookSecretUnconfigured } from "@/lib/security/webhook-auth";

/**
 * Shared shell of the two Telegram webhooks. A failure answers 500, so the sender (Telegram
 * itself, or our relay on Telegram Serverless) tries again; stored messages are never doubled.
 */
export async function telegramWebhook(
  request: NextRequest,
  config: { token?: string; secret?: string; name: string },
  handle: (update: Record<string, unknown>) => Promise<void>,
): Promise<NextResponse> {
  if (!config.secret) {
    const unconfigured = webhookSecretUnconfigured();
    if (unconfigured) return unconfigured;
  } else if (!secretsMatch(request.headers.get("x-telegram-bot-api-secret-token"), config.secret)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!config.token) return NextResponse.json({ error: "Bot is not configured" }, { status: 503 });

  const update = await request.json().catch(() => null);
  if (!update || typeof update !== "object") return NextResponse.json({ ok: true });
  try {
    await handle(update as Record<string, unknown>);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(`[${config.name}] update failed:`, err instanceof Error ? err.message : "unknown error");
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}
