import { NextRequest, NextResponse } from "next/server";
import { reconcilePayments } from "@udo/shared/integrations";
import { showInTeamGroup } from "@/lib/payments";
import { secretsMatch } from "@/lib/security/webhook-auth";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";
// "force-dynamic" alone is not enough: in a route with only GET, Next.js 14 keeps database answers
// for a year, so an old status or a replaced bank key would stay in use.
export const fetchCache = "force-no-store";
export const maxDuration = 60;

// GET /api/payments/reconcile — daily Vercel cron (vercel.json). Finds payments whose notification was lost.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !secretsMatch(request.headers.get("authorization"), `Bearer ${secret}`)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { checked, failed, messageIds } = await reconcilePayments(createServiceClient());
  for (const id of messageIds) await showInTeamGroup(id);
  if (failed) console.error(`[payments] ${failed} of ${checked} attempts could not be checked`);
  return NextResponse.json({ checked, failed, found: messageIds.length });
}
