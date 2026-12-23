import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/authz/guard";
import { activeOrderId } from "@/lib/inbox/conversations";
import { createTelegramLink } from "@/lib/inbox/links";

// POST /api/conversations/:id/telegram-link — "track your order in Telegram" link to send to the client.
export async function POST(_request: NextRequest, { params }: { params: { id: string } }) {
  const authz = await requireAdminPermission("messages.manage");
  if (!authz.ok) return authz.response;
  const leadId = await activeOrderId(params.id);
  if (!leadId) return NextResponse.json({ error: "У клієнта немає активного замовлення" }, { status: 400 });
  const url = await createTelegramLink({ purpose: "order", lead_id: leadId });
  if (!url) return NextResponse.json({ error: "Telegram-бота не налаштовано" }, { status: 503 });
  return NextResponse.json({ url });
}
