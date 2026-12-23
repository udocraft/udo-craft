import { describe, expect, it } from "vitest";
import { isResetPhrase, resolveResetGroups } from "./data-reset";

const keys = (chosen: unknown) => resolveResetGroups(chosen)?.map((g) => g.key) ?? null;

describe("data reset", () => {
  it("never turns an empty or broken choice into 'everything'", () => {
    for (const bad of [undefined, null, [], "orders", {}, ["orders", "users"], [null]]) expect(keys(bad)).toBeNull();
  });
  it("takes orders with the catalogue and deletes them first", () => {
    expect(keys(["catalog"])).toEqual(["orders", "catalog"]);
  });
  it("adds nothing to an independent choice", () => {
    expect(keys(["analytics", "analytics"])).toEqual(["analytics"]);
  });
  it("accepts the phrase in any case, and nothing else", () => {
    expect(isResetPhrase("  Видалити  дані ")).toBe(true);
    for (const bad of ["", "видалити", "hard reset", null]) expect(isResetPhrase(bad)).toBe(false);
  });
});
