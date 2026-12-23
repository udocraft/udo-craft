import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/authz/guard";
import { InboxError, retryMessage } from "@/lib/inbox/deliver";

export const maxDuration = 60;

// POST /api/messages/:id/retry — sends a failed reply again, without repeating parts that arrived.
export async function POST(_request: NextRequest, { params }: { params: { id: string } }) {
  const authz = await requireAdminPermission("messages.manage");
  if (!authz.ok) return authz.response;
  try {
    return NextResponse.json(await retryMessage(params.id));
  } catch (err) {
    if (err instanceof InboxError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[messages] retry failed:", err);
    return NextResponse.json({ error: "Не вдалося надіслати" }, { status: 500 });
  }
}
