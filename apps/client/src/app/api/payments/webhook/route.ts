import { NextRequest, NextResponse } from "next/server";
import { syncByAttemptId } from "@udo/shared/integrations";
import { announce, isPaymentId } from "@/lib/payments";
import { createServiceClient } from "@/lib/supabase/service";

export const maxDuration = 60;

// Portmone repeats a notification until it receives this answer.
const accepted = () => NextResponse.json({ errorCode: "0", reason: "OK" });

// POST /api/payments/webhook — notifications of monobank and Portmone.
// Only the payment's id is read from them. The status and the amount are then requested from the
// bank, so a forged notification cannot mark anything as paid.
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const attemptId = body?.reference ?? body?.shopOrderNumber;
  if (typeof attemptId !== "string" || !isPaymentId(attemptId)) return accepted();
  try {
    await announce(await syncByAttemptId(createServiceClient(), attemptId));
    return accepted();
  } catch (err) {
    console.error("[payments] notification failed:", err instanceof Error ? err.message : "unknown error");
    return NextResponse.json({ errorCode: "1", reason: "Try again" }, { status: 500 });
  }
}
