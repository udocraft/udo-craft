import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/authz/guard";
import { viewIntegrations } from "@/lib/integrations/manage";

export const dynamic = "force-dynamic";

// GET /api/integrations — state of every integration. Keys never leave the server, only hints.
export async function GET() {
  const authz = await requireAdminPermission("integrations.manage");
  if (!authz.ok) return authz.response;
  return NextResponse.json(await viewIntegrations());
}
