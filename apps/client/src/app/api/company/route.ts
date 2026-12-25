import { NextResponse } from "next/server";
import { COMPANY_SLUG, companyFromSaved, publicCompany } from "@udo/shared/company";
import { catalogueJson } from "@/lib/catalogue";
import { createServiceClient } from "@/lib/supabase/service";

// Read on request; the minute-long copy is the CDN's (see lib/catalogue.ts).
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// Public: the checkout and the invoices made in the browser. An unreadable table is an
// error, not the defaults, so an invoice never carries outdated bank details.
export async function GET() {
  const { data, error } = await createServiceClient().from("cms_content").select("body").eq("slug", COMPANY_SLUG).maybeSingle();
  if (error) {
    console.error("[company] read failed:", error.message);
    return NextResponse.json({ error: "Company details are unavailable" }, { status: 500 });
  }
  return catalogueJson(publicCompany(companyFromSaved(data?.body)));
}
