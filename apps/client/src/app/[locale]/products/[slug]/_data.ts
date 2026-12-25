import { cache } from "react";
import type { Material, ProductColorVariant } from "@udo/shared";
import { createServiceClient } from "@/lib/supabase/service";
import type { ProductWithMeta } from "./_types";

/**
 * Rows of an answered query. A failed one throws: the page is ISR, so "no rows" in its place would
 * be saved as "no such product" and served after the database is back. When a render throws, Next
 * saves nothing and keeps the last good copy; getProductSlugs makes sure there is one.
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

let slugs: Promise<string[]> | undefined;

/**
 * Slugs to render at build. Without a database (CI, a local build) the list is empty and pages render on first request.
 * Next asks once per locale, one after another, and a failed read takes about 7 s of retries: without
 * sharing the answer, 11 locales run past the 60 s limit and the build fails.
 */
export function getProductSlugs(): Promise<string[]> {
  return (slugs ??= readProductSlugs());
}

async function readProductSlugs(): Promise<string[]> {
  try {
    return (await getActiveProducts()).map((p) => p.slug || p.id);
  } catch (error) {
    console.warn("Product pages are not prerendered:", error instanceof Error ? error.message : error);
    return [];
  }
}
