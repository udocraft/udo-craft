import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { attemptsOf, createPayment, livePaymentProvider, type Payment } from "@udo/shared/integrations";
import { requireAdminPermission } from "@/lib/authz/guard";
import { paymentErrorResponse, payUrl, sendPaymentLink } from "@/lib/payments";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const NewPayment = z.object({
  lead_id: z.string().uuid(),
  purpose: z.enum(["full", "deposit", "balance", "custom"]),
  amount_cents: z.number().int().positive().optional(),
  send: z.boolean().default(false),
});

// GET /api/payments?lead_id= — payments of one order.
export async function GET(request: NextRequest) {
  const authz = await requireAdminPermission("payments.manage");
  if (!authz.ok) return authz.response;
  const leadId = z.string().uuid().safeParse(request.nextUrl.searchParams.get("lead_id"));
  if (!leadId.success) return NextResponse.json({ error: "lead_id required" }, { status: 400 });
  const db = createServiceClient();
  const [{ data, error }, provider] = await Promise.all([
    db.from("payments").select("*").eq("lead_id", leadId.data).order("created_at", { ascending: false }),
    livePaymentProvider(db),
  ]);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const payments = (data ?? []) as Payment[];
  const attempts = payments.length ? await attemptsOf(db, payments.map((p) => p.id)) : [];
  return NextResponse.json({
    provider: provider?.provider ?? null,
    can_refund: authz.permissions.has("payments.refund"),
    payments: payments.map((payment) => {
      const last = attempts.find((a) => a.payment_id === payment.id && a.paid_cents > 0) ?? attempts.find((a) => a.payment_id === payment.id);
      return { ...payment, url: payUrl(payment.id), provider: last?.provider ?? null, attempt_status: last?.status ?? null, details: last?.details ?? {} };
    }),
  });
}

// POST /api/payments — create a payment link, and send it to the client if asked.
export async function POST(request: NextRequest) {
  const authz = await requireAdminPermission("payments.manage");
  if (!authz.ok) return authz.response;
  const parsed = NewPayment.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Перевірте введені дані" }, { status: 400 });
  const { lead_id, purpose, amount_cents, send } = parsed.data;
  try {
    const payment = await createPayment(createServiceClient(), { leadId: lead_id, purpose, customCents: amount_cents, userId: authz.user.id });
    const warning = send ? await sendPaymentLink(payment, authz.user.email) : null;
    return NextResponse.json({ url: payUrl(payment.id), warning }, { status: 201 });
  } catch (err) {
    return paymentErrorResponse(err);
  }
}
