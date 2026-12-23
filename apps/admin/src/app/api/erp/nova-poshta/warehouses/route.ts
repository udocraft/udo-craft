import { NextRequest, NextResponse } from "next/server";
import { parseNpQuery } from "@udo/shared/integrations/nova-poshta";
import { saved } from "@/lib/integrations/live";
import { searchNovaPoshta } from "@/lib/integrations/nova-poshta";
import { apiError, requireErpUser } from "../../_lib";

// GET /api/erp/nova-poshta/warehouses?type=cities&q= | ?type=warehouses&city=&q= — address search.
export async function GET(request: NextRequest) {
  const { error } = await requireErpUser();
  if (error) return error;
  const query = parseNpQuery(request.nextUrl.searchParams);
  if (!query) return NextResponse.json({ options: [] });
  try {
    // The search also works without a key.
    const apiKey = (await saved("nova_poshta"))?.secrets.api_key ?? "";
    return NextResponse.json({ options: await searchNovaPoshta(apiKey, query) });
  } catch (err) {
    return apiError(err, 502);
  }
}
