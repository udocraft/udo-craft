import { createServiceClient } from "@/lib/supabase/service";
import { NextRequest, NextResponse } from "next/server";
import { catalogueJson } from "@/lib/catalogue";

// Read on request. "force-dynamic" alone is not enough: Next.js 14 would still keep the
// database's answer for a year. The minute-long copy is the CDN's, set in catalogueJson.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// SERVICE ROLE JUSTIFICATION:
// This is a public endpoint that serves print type pricing tiers to unauthenticated
// visitors using the order customizer. There is no user session, so the session-based
// createClient() cannot be used. The service role key is required to read
// print_type_pricing without an authenticated user context.
// Note: if RLS policies allow public SELECT on the print_type_pricing table via the
// anon key, this could be replaced with the anon client.

export async function GET(request: NextRequest) {
  const supabase = createServiceClient();
  const printType = new URL(request.url).searchParams.get("print_type");

  let query = supabase.from("print_type_pricing").select("*").eq("is_active", true);
  if (printType) query = query.eq("print_type", printType);

  const { data, error } = await query.order("print_type").order("sort_order");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  // The text and photo columns are missing until their migration has run.
  return catalogueJson((data ?? []).map((r) => ({
    id: r.id, print_type: r.print_type, size_label: r.size_label, size_min_cm: r.size_min_cm, size_max_cm: r.size_max_cm,
    qty_tiers: r.qty_tiers, sort_order: r.sort_order, description: r.description, description_en: r.description_en, image_url: r.image_url,
  })));
}
