import { NextRequest, NextResponse } from "next/server";
import { ilikeExact } from "@/lib/auth/email-match";
import { isPaymentId } from "@/lib/payments";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

// GET /api/cabinet/payments?lead_id= — the open payment of one of the customer's orders (or null) and what was already paid.
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const leadId = request.nextUrl.searchParams.get("lead_id") ?? "";
  if (!isPaymentId(leadId)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  // Ownership: RLS, plus the explicit email filter for staff accounts, who can read every order.
  const { data: lead } = await supabase
    .from("leads").select("id").eq("id", leadId)
    .ilike("customer_data->>email", ilikeExact(user.email ?? "")).maybeSingle();
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data, error } = await createServiceClient()
    .from("payments").select("id, amount_cents, purpose, status, paid_cents, refunded_cents, paid_at")
    .eq("lead_id", lead.id).neq("status", "cancelled").order("created_at");
  if (error) {
    console.error("[payments] not loaded:", error.message);
    return NextResponse.json({ error: "Payments not loaded" }, { status: 500 });
  }
  const isOpen = (p: { status: string }) => p.status === "pending" || p.status === "processing";
  return NextResponse.json({ payment: data.find(isOpen) ?? null, history: data.filter((p) => !isOpen(p)) });
}
