import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminPermission } from "@/lib/authz/guard";
import { createServiceClient } from "@/lib/supabase/service";
import { InboxError, sendManagerMessage } from "@/lib/inbox/deliver";
import { isOwnFile } from "@/lib/inbox/media";
import { mirrorToTeam } from "@/lib/inbox/team";

export const maxDuration = 60;

// GET /api/messages?conversation_id=… (inbox) or ?lead_id=… (chat of one order)
export async function GET(request: NextRequest) {
  const authz = await requireAdminPermission("messages.read");
  if (!authz.ok) return authz.response;

  const params = request.nextUrl.searchParams;
  const conversationId = params.get("conversation_id");
  const leadId = params.get("lead_id");
  if (!conversationId && !leadId) {
    return NextResponse.json({ error: "conversation_id or lead_id required" }, { status: 400 });
  }

  const db = createServiceClient();
  const { data, error } = await db
    .from("messages")
    .select("*")
    .eq(conversationId ? "conversation_id" : "lead_id", (conversationId ?? leadId)!)
    .order("created_at", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const unread = (data ?? []).filter((m) => m.sender === "client" && !m.read_at);
  if (unread.length) {
    const read_at = new Date().toISOString();
    await db.from("messages").update({ read_at }).in("id", unread.map((m) => m.id));
    unread.forEach((m) => { m.read_at = read_at; });
  }
  return NextResponse.json(data);
}

const SendSchema = z
  .object({
    conversation_id: z.string().uuid().optional(),
    lead_id: z.string().uuid().optional(),
    channel: z.enum(["web", "telegram", "instagram"]).optional(),
    body: z.string().max(20_000).default(""),
    // The server downloads these files to pass them on, so only our own storage is allowed.
    attachments: z.array(z.string().refine(isOwnFile, "Unknown file address")).max(10).default([]),
  })
  .refine((m) => m.conversation_id || m.lead_id, { message: "conversation_id or lead_id required" })
  .refine((m) => m.body.trim() || m.attachments.length, { message: "body or attachments required" });

export async function POST(request: NextRequest) {
  const authz = await requireAdminPermission("messages.manage");
  if (!authz.ok) return authz.response;
  const parsed = SendSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid message" }, { status: 400 });
  }
  const { conversation_id, lead_id, channel, body, attachments } = parsed.data;
  try {
    const message = await sendManagerMessage({
      conversationId: conversation_id,
      leadId: lead_id,
      channel,
      body: body.trim(),
      attachments,
      senderEmail: authz.user.email,
    });
    if (message) await mirrorToTeam(message);
    return NextResponse.json(message, { status: 201 });
  } catch (err) {
    if (err instanceof InboxError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[messages] send failed:", err);
    return NextResponse.json({ error: "Не вдалося надіслати" }, { status: 500 });
  }
}
