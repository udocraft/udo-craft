import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { cancelPayment, getPayment, refundPayment, syncPayment } from "@udo/shared/integrations";
import { logAdminAuditEvent } from "@/lib/authz/audit";
import { requireAdminPermission } from "@/lib/authz/guard";
import { paymentErrorResponse, sendPaymentLink, showInTeamGroup } from "@/lib/payments";
import { createServiceClient } from "@/lib/supabase/service";

export const maxDuration = 60;

const Action = z.object({ action: z.enum(["refresh", "cancel", "refund", "send"]) });

// POST /api/payments/:id — ask the bank for the status, cancel the link, return the money, or send the link.
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const parsed = Action.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !z.string().uuid().safeParse(params.id).success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const { action } = parsed.data;
  const authz = await requireAdminPermission(action === "refund" ? "payments.refund" : "payments.manage");
  if (!authz.ok) return authz.response;
  const db = createServiceClient();
  try {
    if (action === "send") {
      const payment = await getPayment(db, params.id);
      if (payment?.status !== "pending") return NextResponse.json({ error: "Посилання вже неактивне" }, { status: 409 });
      return NextResponse.json({ warning: await sendPaymentLink(payment, authz.user.email) });
    }
    const result = await { refresh: syncPayment, cancel: cancelPayment, refund: refundPayment }[action](db, params.id);
    if (action !== "refresh") {
      await logAdminAuditEvent({ actorUserId: authz.user.id, action: `payment.${action}`, resourceType: "payment", resourceId: params.id });
    }
    if (result?.messageId) await showInTeamGroup(result.messageId);
    return NextResponse.json({ status: result?.status ?? "pending" });
  } catch (err) {
    return paymentErrorResponse(err);
  }
}
