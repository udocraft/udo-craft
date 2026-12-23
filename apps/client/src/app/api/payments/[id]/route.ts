import { NextRequest, NextResponse } from "next/server";
import { getPayment, syncPayment } from "@udo/shared/integrations";
import { announce, isPaymentId } from "@/lib/payments";
import { rateLimit } from "@/lib/rate-limit";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";
// "force-dynamic" alone is not enough: in a route with only GET, Next.js 14 keeps database answers
// for a year, so an old status or a replaced bank key would stay in use.
export const fetchCache = "force-no-store";

// GET /api/payments/:id — current status. Asks the bank while the payment is still open.
export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const { success } = await rateLimit(request, { scope: "payment-status", limit: 30, window: 60 });
  if (!success) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const db = createServiceClient();
  const payment = isPaymentId(params.id) ? await getPayment(db, params.id) : null;
  if (!payment) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (payment.status !== "pending" && payment.status !== "processing") return NextResponse.json({ status: payment.status });
  try {
    const result = await syncPayment(db, payment.id);
    await announce(result);
    return NextResponse.json({ status: result?.status ?? payment.status });
  } catch (err) {
    console.error("[payments] status not checked:", err instanceof Error ? err.message : "unknown error");
    return NextResponse.json({ status: payment.status });
  }
}
