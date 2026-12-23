import { createServiceClient } from "@/lib/supabase/service";
import { NextResponse } from "next/server";
import { catalogueJson } from "@/lib/catalogue";

// Read on request. "force-dynamic" alone is not enough: Next.js 14 would still keep the
// database's answer for a year. The minute-long copy is the CDN's, set in catalogueJson.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

// Public read endpoint for the order customizer. It exposes only configured
// size-chart rows needed to render product sizing hints for unauthenticated users.
export async function GET() {
  try {
    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from("size_charts")
      .select("id, name, rows, image_url")
      .order("created_at", { ascending: false });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return catalogueJson(data ?? []);
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
