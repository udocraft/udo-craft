import { afterEach, describe, expect, it, vi } from "vitest";

const answers: Record<string, { data: unknown; error: { message: string } | null }> = {};
let clientFails = false;

vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => {
    if (clientFails) throw new Error("no settings");
    return {
      from: (table: string) => {
        const answer = answers[table] ?? { data: [], error: null };
        const query = { select: () => query, eq: () => query, in: () => query, order: () => query, then: (ok: (v: unknown) => unknown) => Promise.resolve(answer).then(ok) };
        return query;
      },
    };
  },
}));

import { loadHomeData } from "./data";

describe("loadHomeData", () => {
  afterEach(() => {
    for (const k of Object.keys(answers)) delete answers[k];
    clientFails = false;
    vi.restoreAllMocks();
  });

  it("tells an empty catalogue from one that could not be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await loadHomeData("en")).toMatchObject({ products: [], catalogueFailed: false });

    answers.products = { data: null, error: { message: "down" } };
    expect(await loadHomeData("en")).toMatchObject({ products: [], catalogueFailed: true });
  });

  it.each(["product_color_variants", "materials"])("does not offer products when %s could not be read", async (table) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    answers.products = { data: [{ id: "p1", name: "Tee", is_active: true }], error: null };
    answers[table] = { data: null, error: { message: "down" } };
    expect(await loadHomeData("en")).toMatchObject({ catalogueFailed: true });
  });

  it.each(["categories", "cms_published"])("still offers products without %s", async (table) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    answers[table] = { data: null, error: { message: "down" } };
    expect(await loadHomeData("en")).toMatchObject({ catalogueFailed: false });
  });

  it("reports a failure when the database cannot be reached at all", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    clientFails = true;
    expect(await loadHomeData("en")).toMatchObject({ products: [], catalogueFailed: true });
  });
});
