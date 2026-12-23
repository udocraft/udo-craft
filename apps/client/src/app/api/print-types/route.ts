import { NextResponse, type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { catalogueJson } from "@/lib/catalogue";

// Read on request. "force-dynamic" alone is not enough: Next.js 14 would still keep the
// database's answer for a year. The minute-long copy is the CDN's, set in catalogueJson.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// Public list of print types the customizer may offer (active only by default).
// Same service-role pattern as /api/print-type-pricing; the table is also
// readable with the anon key under RLS.
// ?all=1 also returns hidden types (for labels on older orders, e.g. invoices).
export async function GET(request: NextRequest) {
  const all = new URL(request.url).searchParams.get("all") === "1";
  let query = createServiceClient()
    .from("print_types")
    .select("*"); // the English and photo columns are missing until their migration has run
  if (!all) query = query.eq("is_active", true);
  const { data, error } = await query.order("sort_order").order("label");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return catalogueJson(
    (data ?? []).map((t) => ({ id: t.id, label: t.label, color: t.color, desc: t.description, label_en: t.label_en, desc_en: t.description_en, image_url: t.image_url })),
  );
}
