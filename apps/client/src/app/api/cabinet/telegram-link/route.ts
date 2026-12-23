import { NextRequest, NextResponse } from "next/server";
import { OrderTelegramLinkRequestSchema } from "@udo/shared";
import { parseJsonBody } from "@/lib/api/request";
import { ilikeExact } from "@/lib/auth/email-match";
import { rateLimit } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { createOrderTelegramLink, telegramBotName } from "@/lib/telegram-link";

export const dynamic = "force-dynamic";

// GET /api/cabinet/telegram-link — whether the bot is connected, so the button can be shown.
export async function GET() {
  const name = await telegramBotName().catch(() => null);
  return NextResponse.json({ available: !!name });
}

// POST /api/cabinet/telegram-link — a link that opens the bot and follows one of the customer's orders.
export async function POST(request: NextRequest) {
  const { success } = await rateLimit(request, { scope: "telegram-link", limit: 10, window: 60 });
  if (!success) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsedBody = await parseJsonBody(request, OrderTelegramLinkRequestSchema);
  if (!parsedBody.ok) return parsedBody.response;

  // Ownership: RLS, plus the explicit email filter for staff accounts, who can read every order.
  const { data: lead } = await supabase
    .from("leads")
    .select("id")
    .eq("id", parsedBody.data.lead_id)
    .ilike("customer_data->>email", ilikeExact(user.email ?? ""))
    .maybeSingle();
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const url = await createOrderTelegramLink(lead.id);
  if (!url) return NextResponse.json({ error: "Telegram is not available" }, { status: 503 });
  return NextResponse.json({ url });
}
