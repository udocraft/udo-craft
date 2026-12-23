import { NextRequest, NextResponse } from "next/server";
import { syncPayment } from "@udo/shared/integrations";
import { announce, isPaymentId, localeOf, payPath, siteUrl } from "@/lib/payments";
import { rateLimit } from "@/lib/rate-limit";
import { createServiceClient } from "@/lib/supabase/service";

export const maxDuration = 60;

// The customer comes back from the bank: monobank sends them with GET, Portmone with a form POST.
// Whatever the request says is ignored; the status comes from the bank itself.
async function handle(request: NextRequest, { params }: { params: { id: string } }) {
  if (!isPaymentId(params.id)) return NextResponse.redirect(siteUrl(), 303);
  const { success } = await rateLimit(request, { scope: "payment-return", limit: 30, window: 60 });
  if (success) {
    try {
      await announce(await syncPayment(createServiceClient(), params.id));
    } catch (err) {
      // The page keeps asking, and the bank's notification arrives separately.
      console.error("[payments] return not checked:", err instanceof Error ? err.message : "unknown error");
    }
  }
  const locale = localeOf(request.nextUrl.searchParams.get("locale"));
  return NextResponse.redirect(`${siteUrl()}${payPath(params.id, locale)}?returned=1`, 303);
}

export { handle as GET, handle as POST };
