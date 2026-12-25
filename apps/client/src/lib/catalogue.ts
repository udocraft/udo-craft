import { NextResponse } from "next/server";

/**
 * Public catalogue requests of the shop. They are the same for everybody and answered from
 * the CDN copy, so they do not count towards the visitor's API limit (one opening of the
 * customizer makes eight of them). Exact addresses only: any other query would miss the
 * copy and reach the database, so it stays limited.
 */
const CATALOGUE_URLS = new Set([
  "/api/products?active=true",
  "/api/categories",
  "/api/materials",
  "/api/size-charts",
  "/api/print-zones",
  "/api/product-color-variants",
  "/api/print-type-pricing",
  "/api/print-types",
  "/api/print-types?all=1",
  "/api/company",
]);

export function isCatalogueRequest(method: string, pathname: string, search: string): boolean {
  return (method === "GET" || method === "HEAD") && CATALOGUE_URLS.has(pathname + search);
}

/** The copy is at most a minute old: fresh for 30 seconds, then renewed while it is still served. */
export const CATALOGUE_CACHE = "public, max-age=0, s-maxage=30, stale-while-revalidate=30";

/** Only for successful answers: errors must not be kept. */
export function catalogueJson(data: unknown): NextResponse {
  return NextResponse.json(data, { headers: { "Cache-Control": CATALOGUE_CACHE } });
}
