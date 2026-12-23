import type { createServiceClient } from "@/lib/supabase/service";
import { live } from "@/lib/integrations/live";
import { telegram } from "./telegram-api";

/** Only these three moves are announced to the client. */
const CLIENT_TEXT: Record<string, string> = {
  in_progress: "🔄 Ваше замовлення {n} взято в роботу.",
  production: "🏭 Ваше замовлення {n} у виробництві.",
  completed: "✅ Ваше замовлення {n} готове! Менеджер напише щодо отримання.",
};

export const orderNumber = (leadId: string) => leadId.slice(0, 8).toUpperCase();

export function statusTextForClient(leadId: string, status: string): string | null {
  return CLIENT_TEXT[status]?.replace("{n}", orderNumber(leadId)) ?? null;
}

/** Tells the client on Telegram, if they linked it. Never throws and never blocks the status change. */
export async function notifyOrderStatus(service: ReturnType<typeof createServiceClient>, leadId: string, status: string): Promise<void> {
  const text = statusTextForClient(leadId, status);
  if (!text) return;
  try {
    const token = (await live("telegram_client"))?.secrets.bot_token;
    if (!token) return;
    const { data: lead } = await service.from("leads").select("conversation_id").eq("id", leadId).maybeSingle();
    if (!lead?.conversation_id) return;
    const { data: accounts } = await service
      .from("conversation_identities")
      .select("external_id")
      .eq("conversation_id", lead.conversation_id)
      .eq("channel", "telegram")
      .is("blocked_at", null);
    for (const { external_id } of accounts ?? []) {
      const res = await telegram(token, "sendMessage", { chat_id: external_id, text });
      if (res.error_code === 403) {
        await service
          .from("conversation_identities").update({ blocked_at: new Date().toISOString() })
          .eq("channel", "telegram").eq("external_id", external_id);
      } else if (!res.ok) {
        console.error("[inbox] status not sent to client:", res.description);
      }
    }
  } catch (err) {
    console.error("[inbox] status notification failed:", err instanceof Error ? err.message : "unknown error");
  }
}
