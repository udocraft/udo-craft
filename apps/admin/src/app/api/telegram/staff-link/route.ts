import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/authz/guard";
import { createTelegramLink } from "@/lib/inbox/links";

// POST /api/telegram/staff-link — one-time link that ties the signed-in manager's Telegram to their account.
export async function POST() {
  const authz = await requireAdminPermission("messages.manage");
  if (!authz.ok) return authz.response;
  const url = await createTelegramLink({ purpose: "staff", user_id: authz.user.id });
  if (!url) return NextResponse.json({ error: "Бота команди не налаштовано" }, { status: 503 });
  return NextResponse.json({ url });
}
