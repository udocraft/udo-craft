import { cache } from "react";
import type { Material, ProductColorVariant } from "@udo/shared";
import { createServiceClient } from "@/lib/supabase/service";
import type { ProductWithMeta } from "./_types";

/**
 * Rows of an answered query. A failed one throws: the page is ISR, so "no rows" in its place would
 * be saved as "no such product" and served after the database is back. When a render throws, Next
 * saves nothing and keeps the last good copy, or shows pages/_error.tsx if there is none.
 */
function rowsOrThrow<T>(what: string, { data, error }: { data: unknown; error: { message: string } | null }): T[] {
  if (error) throw new Error(`product page: ${what} query failed: ${error.message}`);
  return (data ?? []) as T[];
}

// One query per render, shared by generateMetadata and the page.
export const getActiveProducts = cache(async () =>
  rowsOrThrow<ProductWithMeta>(
    "products",
    await createServiceClient()
      .from("products")
      .select("*, discount_grid, category_id, size_chart_id, marketing_meta")
      .eq("is_active", true),
  ),
);

export async function getActiveVariants(): Promise<ProductColorVariant[]> {
  return rowsOrThrow(
    "colours",
    await createServiceClient().from("product_color_variants").select("*").eq("is_active", true).order("sort_order"),
  );
}

export async function getActiveMaterials(): Promise<Material[]> {
  return rowsOrThrow("materials", await createServiceClient().from("materials").select("*").eq("is_active", true));
}
