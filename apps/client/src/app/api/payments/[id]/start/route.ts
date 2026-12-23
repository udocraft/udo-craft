import { NextRequest, NextResponse } from "next/server";
import { PaymentError, startPayment } from "@udo/shared/integrations";
import { announce, isPaymentId, localeOf, siteUrl } from "@/lib/payments";
import { rateLimit } from "@/lib/rate-limit";
import { createServiceClient } from "@/lib/supabase/service";

export const maxDuration = 60;

// POST /api/payments/:id/start — the bank's page for this payment. The id is the secret part of the customer's link.
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const { success } = await rateLimit(request, { scope: "payment-start", limit: 15, window: 60 });
  if (!success) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  if (!isPaymentId(params.id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await request.json().catch(() => null);
  try {
    const result = await startPayment(createServiceClient(), params.id, {
      returnUrl: `${siteUrl()}/api/payments/${params.id}/return?locale=${localeOf(body?.locale)}`,
      webhookUrl: `${siteUrl()}/api/payments/webhook`,
    });
    await announce(result);
    return NextResponse.json("url" in result ? { url: result.url } : { status: result.status });
  } catch (err) {
    if (err instanceof PaymentError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[payments] not started:", err instanceof Error ? err.message : "unknown error");
    return NextResponse.json({ error: "Payment is not available" }, { status: 502 });
  }
}
