import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/authz/guard";
import { createServiceClient } from "@/lib/supabase/service";

const PAGE = 100;
const UUID = /^[0-9a-f-]{36}$/i;

// GET /api/conversations — inbox list, newest first. `before` loads the next page.
export async function GET(request: NextRequest) {
  const authz = await requireAdminPermission("messages.read");
  if (!authz.ok) return authz.response;
  const params = request.nextUrl.searchParams;
  const channel = params.get("channel");
  const before = params.get("before");
  const db = createServiceClient();

  let id = params.get("id");
  const leadId = params.get("lead_id");
  if (leadId && UUID.test(leadId)) {
    const { data } = await db.from("leads").select("conversation_id").eq("id", leadId).maybeSingle();
    if (!data?.conversation_id) return NextResponse.json([]);
    id = data.conversation_id;
  }

  const { data, error } = await db.rpc("inbox_conversations", {
    p_limit: PAGE,
    p_before: before && !Number.isNaN(Date.parse(before)) ? before : null,
    p_channel: channel && ["web", "telegram", "instagram"].includes(channel) ? channel : null,
    p_query: params.get("q")?.slice(0, 100) || null,
    p_id: id && UUID.test(id) ? id : null,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data ?? []);
}
