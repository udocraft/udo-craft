import { NextRequest, NextResponse } from "next/server";
import { secretsMatch } from "@/lib/security/webhook-auth";
import { createServiceClient } from "@/lib/supabase/service";
import type { StoredMessage } from "@/lib/inbox/conversations";
import { mirrorToTeam } from "@/lib/inbox/team";

export const maxDuration = 60;

// POST /api/inbox/dispatch — the storefront reports a new website message, so the team sees it in Telegram.
export async function POST(request: NextRequest) {
  const secret = process.env.INBOX_DISPATCH_SECRET;
  if (!secret) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  if (!secretsMatch(request.headers.get("authorization"), `Bearer ${secret}`)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  if (typeof body?.message_id !== "string") return NextResponse.json({ error: "message_id required" }, { status: 400 });
  const { data } = await createServiceClient().from("messages").select("*").eq("id", body.message_id).maybeSingle();
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await mirrorToTeam(data as StoredMessage);
  return NextResponse.json({ ok: true });
}
