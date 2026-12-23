import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CATALOGUE_CACHE, catalogueJson, isCatalogueRequest } from "./catalogue";

const ROUTES = ["products", "categories", "materials", "size-charts", "print-zones", "product-color-variants", "print-type-pricing", "print-types"];

describe("catalogue requests", () => {
  it("skip the visitor limit only at the addresses the shop uses", () => {
    expect(isCatalogueRequest("GET", "/api/products", "?active=true")).toBe(true);
    expect(isCatalogueRequest("GET", "/api/size-charts", "")).toBe(true);
    // A made-up query would miss the CDN copy and reach the database.
    expect(isCatalogueRequest("GET", "/api/size-charts", "?x=1")).toBe(false);
    expect(isCatalogueRequest("GET", "/api/products", "")).toBe(false);
    expect(isCatalogueRequest("POST", "/api/categories", "")).toBe(false);
    expect(isCatalogueRequest("GET", "/api/leads", "")).toBe(false);
  });

  it("include every catalogue address the customizer opens with", () => {
    const page = readFileSync("src/app/[locale]/order/page.tsx", "utf8");
    const used = [...page.matchAll(/"(\/api\/[^"?]+)(\?[^"]*)?"/g)];
    expect(used.length).toBeGreaterThan(5);
    for (const [, path, query = ""] of used) expect(isCatalogueRequest("GET", path, query), path + query).toBe(true);
  });

  it.each(ROUTES)("%s is read on request, not frozen at build time", (route) => {
    const source = readFileSync(`src/app/api/${route}/route.ts`, "utf8");
    expect(source).toContain('export const dynamic = "force-dynamic"');
    expect(source).toContain('export const fetchCache = "force-no-store"');
    expect(source).toContain("return catalogueJson(");
  });

  it("are kept for a minute at most", () => {
    expect(catalogueJson([]).headers.get("cache-control")).toBe(CATALOGUE_CACHE);
    const seconds = [...CATALOGUE_CACHE.matchAll(/(?:s-maxage|revalidate)=(\d+)/g)].reduce((sum, m) => sum + Number(m[1]), 0);
    expect(seconds).toBeLessThanOrEqual(60);
  });
});
