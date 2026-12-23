import { NextRequest, NextResponse } from "next/server";
import { secretsMatch } from "@/lib/security/webhook-auth";
import { renewInstagramToken } from "@/lib/inbox/instagram-api";

export const dynamic = "force-dynamic";
// "force-dynamic" alone is not enough: in a route with only GET, Next.js 14 keeps answers for a year.
// The job then "renewed" the token from Instagram's first answer, without asking again, and put an
// old token over one entered by hand.
export const fetchCache = "force-no-store";

// GET /api/instagram/refresh-token — weekly Vercel cron (vercel.json). The token dies after 60 days without it.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !secretsMatch(request.headers.get("authorization"), `Bearer ${secret}`)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const result = await renewInstagramToken();
  if (!result) return NextResponse.json({ ok: true, skipped: "Instagram is not connected" });
  if (!result.ok) {
    console.error("[instagram] token not renewed:", result.error);
    return NextResponse.json({ error: result.error }, { status: 502 });
  }
  return NextResponse.json({ ok: true, ...result.data });
}
