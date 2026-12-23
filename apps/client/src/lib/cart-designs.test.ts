import { describe, expect, it } from "vitest";
import { cartDesigns, describeVariants, designAt, replaceDesign } from "./cart-designs";

const line = (id: string, quantity: number, designGroupId?: string) => ({ id, quantity, designGroupId, unitPriceCents: 1000, printCostCents: 100 });
const cart = [line("a", 1), line("b", 2, "g"), line("c", 3, "g"), line("d", 4)];
const ids = (lines: { id: string }[]) => lines.map((l) => l.id).join("");

describe("cart designs", () => {
  it("shows the sizes and colours of one design as one entry", () => {
    const designs = cartDesigns(cart);
    expect(designs.map((d) => [d.index, ids(d.lines), d.quantity, d.totalCents])).toEqual([[0, "a", 1, 1100], [1, "bc", 5, 5500], [3, "d", 4, 4400]]);
  });
  it("finds, replaces and removes a whole design from any of its lines", () => {
    expect(ids(designAt(cart, 2))).toBe("bc");
    expect(ids(replaceDesign(cart, 1, [line("x", 1, "g"), line("y", 1, "g")]))).toBe("axyd");
    expect(ids(replaceDesign(cart, 1, []))).toBe("ad");
    expect(ids(replaceDesign(cart, 0, []))).toBe("bcd");
  });
  it("describes the variants colour by colour", () => {
    expect(describeVariants([{ color: "Black", size: "S", quantity: 5 }, { color: "Black", size: "M", quantity: 10 }, { color: "White", size: "", quantity: 2 }]))
      .toEqual(["Black: S × 5, M × 10", "White: × 2"]);
  });
});
