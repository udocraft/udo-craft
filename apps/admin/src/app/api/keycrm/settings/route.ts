import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/authz/guard";
import { live } from "@/lib/integrations/live";

export const dynamic = "force-dynamic";

// GET /api/keycrm/settings — whether the orders page offers the import. No keys.
export async function GET() {
  const authz = await requireAdminPermission("erp.manage");
  if (!authz.ok) return authz.response;
  const integration = await live("keycrm");
  return NextResponse.json({ enabled: !!integration, auto_sync: integration?.config.auto_sync === true });
}
