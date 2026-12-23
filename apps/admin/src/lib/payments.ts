import { NextResponse } from "next/server";
import { PaymentError, ProviderError, type Payment } from "@udo/shared/integrations";
import type { StoredMessage } from "@/lib/inbox/conversations";
import { InboxError, sendManagerMessage } from "@/lib/inbox/deliver";
import { mirrorToTeam } from "@/lib/inbox/team";
import { createServiceClient } from "@/lib/supabase/service";

/** The client's page for this payment. Clients can switch its language there. */
export const payUrl = (id: string) => `${(process.env.NEXT_PUBLIC_CLIENT_URL ?? "https://u-do-craft.store").replace(/\/$/, "")}/uk/pay/${id}`;

/** Sends the link the way the client last wrote to us. Returns a warning when it did not arrive. */
export async function sendPaymentLink(payment: Payment, senderEmail?: string | null): Promise<string | null> {
  if (!payment.lead_id) return "Замовлення вже видалено";
  const amount = (payment.amount_cents / 100).toLocaleString("uk-UA", { minimumFractionDigits: 2 });
  const what = payment.purpose === "deposit" ? "Передплата" : "Оплата";
  const url = payUrl(payment.id);
  try {
    const message = await sendManagerMessage({
      leadId: payment.lead_id,
      body: `${what} за замовлення № ${payment.order_number}: ${amount} ₴.\nСплатити карткою: ${url}`,
      attachments: [],
      senderEmail,
      emailAction: { label: `Сплатити ${amount} ₴`, url },
    });
    if (message) await mirrorToTeam(message);
    return message?.delivery_status === "failed" ? `Посилання створено, але не надіслано: ${message.delivery_error}` : null;
  } catch (err) {
    if (err instanceof InboxError) return `Посилання створено, але не надіслано: ${err.message}`;
    throw err;
  }
}

/** New money or a refund: the note from the order chat also goes to the team's Telegram group. */
export async function showInTeamGroup(messageId: string): Promise<void> {
  const { data } = await createServiceClient().from("messages").select("*").eq("id", messageId).maybeSingle();
  if (data) await mirrorToTeam(data as StoredMessage);
}

export function paymentErrorResponse(err: unknown): NextResponse {
  if (err instanceof PaymentError) return NextResponse.json({ error: err.message }, { status: err.status });
  if (err instanceof ProviderError) return NextResponse.json({ error: err.message }, { status: 502 });
  console.error("[payments]", err instanceof Error ? err.message : "unknown error");
  return NextResponse.json({ error: "Помилка сервера. Спробуйте ще раз" }, { status: 500 });
}
