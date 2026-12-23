import { afterEach, describe, expect, it, vi } from "vitest";

const answers: Record<string, { data: unknown; error: { message: string } | null }> = {};

vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    from: (table: string) => {
      const answer = answers[table] ?? { data: [], error: null };
      const query = { select: () => query, eq: () => query, order: () => query, then: (ok: (v: unknown) => unknown) => Promise.resolve(answer).then(ok) };
      return query;
    },
  }),
}));

// Outside a server render React has no cache(); each call then simply runs the query.
vi.mock("react", async (original) => ({ ...(await original<typeof import("react")>()), cache: (fn: unknown) => fn }));

import { getActiveMaterials, getActiveProducts, getActiveVariants } from "./_data";

describe.each([
  ["products", getActiveProducts],
  ["product_color_variants", getActiveVariants],
  ["materials", getActiveMaterials],
] as const)("product page data: %s", (table, load) => {
  afterEach(() => {
    delete answers[table];
  });

  it("returns the rows, and an empty list when there really are none", async () => {
    expect(await load()).toEqual([]);
    answers[table] = { data: [{ id: "a" }], error: null };
    expect(await load()).toEqual([{ id: "a" }]);
  });

  it("throws when the query fails, so the failure is not saved as an empty answer", async () => {
    answers[table] = { data: null, error: { message: "down" } };
    await expect(load()).rejects.toThrow("down");
  });
});

describe("slugs to render at build", () => {
  // The answer is kept for the whole build, so each test needs a fresh module.
  const fresh = async () => {
    vi.resetModules();
    return (await import("./_data")).getProductSlugs;
  };

  afterEach(() => {
    delete answers.products;
    vi.restoreAllMocks();
  });

  it("lists every active product, by id when it has no slug", async () => {
    answers.products = { data: [{ id: "a", slug: "tee" }, { id: "b", slug: null }], error: null };
    expect(await (await fresh())()).toEqual(["tee", "b"]);
  });

  it("is empty when the database cannot be read, so the build still works", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    answers.products = { data: null, error: { message: "down" } };
    const getProductSlugs = await fresh();
    // Asked once per locale, read once.
    expect(await Promise.all([getProductSlugs(), getProductSlugs()])).toEqual([[], []]);
    expect(await getProductSlugs()).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
