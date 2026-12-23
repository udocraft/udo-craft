import { NextRequest, NextResponse } from "next/server";
import { secretsMatch } from "@/lib/security/webhook-auth";
import { renewInstagramToken } from "@/lib/inbox/instagram-api";

export const dynamic = "force-dynamic";

// GET /api/instagram/refresh-token — weekly Vercel cron (vercel.json). The token dies after 60 days without it.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !secretsMatch(request.headers.get("authorization"), `Bearer ${secret}`)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!process.env.INSTAGRAM_ACCESS_TOKEN) return NextResponse.json({ ok: true, skipped: "Instagram is not configured" });
  const result = await renewInstagramToken();
  if (!result.ok) {
    console.error("[instagram] token not renewed:", result.error);
    return NextResponse.json({ error: result.error }, { status: 502 });
  }
  return NextResponse.json({ ok: true, ...result.data });
}
