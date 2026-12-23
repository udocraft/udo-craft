import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/authz/guard";
import { createServiceClient } from "@/lib/supabase/service";
import { identitiesOf } from "@/lib/inbox/conversations";

// POST /api/conversations/:id/order — starts an order for a client who wrote on Telegram or Instagram.
export async function POST(_request: NextRequest, { params }: { params: { id: string } }) {
  const authz = await requireAdminPermission("messages.manage");
  if (!authz.ok) return authz.response;
  const db = createServiceClient();
  const { data: conversation } = await db.from("conversations").select("id, display_name").eq("id", params.id).maybeSingle();
  if (!conversation) return NextResponse.json({ error: "Розмову не знайдено" }, { status: 404 });

  const identities = await identitiesOf(conversation.id);
  const telegram = identities.find((i) => i.channel === "telegram");
  const instagram = identities.find((i) => i.channel === "instagram");
  const { data, error } = await db
    .from("leads")
    .insert({
      status: "new",
      source: identities[0]?.channel ?? "web",
      conversation_id: conversation.id,
      total_amount_cents: 0,
      customer_data: {
        name: conversation.display_name ?? "Клієнт",
        ...(telegram?.username ? { tg_username: telegram.username } : {}),
        ...(instagram ? { social_channel: instagram.username ? `instagram.com/${instagram.username}` : "Instagram" } : {}),
      },
    })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}
