import { describe, expect, it } from "vitest";
import { linesFromPick, parseQuantity, pickFromLines, setPickQuantity, togglePickColor, totalQuantity } from "./variantPick";

const lines = [
  { color: "Black", size: "S", quantity: 5 },
  { color: "Black", size: "M", quantity: 10 },
  { color: "White", size: "M", quantity: 3 },
];

describe("variant pick", () => {
  it("survives the way from order lines and back, in size order", () => {
    const pick = pickFromLines([lines[1], lines[0], lines[2]]);
    expect(linesFromPick(pick, ["S", "M", "L"])).toEqual(lines);
    expect(totalQuantity(lines)).toBe(18);
  });
  it("keeps the quantities of a colour that is switched off and on again", () => {
    const off = togglePickColor(pickFromLines(lines), "Black");
    expect(linesFromPick(off, ["S", "M"])).toEqual([lines[2]]);
    expect(totalQuantity(linesFromPick(togglePickColor(off, "Black"), ["S", "M"]))).toBe(18);
  });
  it("never leaves the order without a colour", () => {
    const one = pickFromLines([lines[0]]);
    expect(togglePickColor(one, "Black")).toBe(one);
  });
  it("skips empty cells and handles products with one size", () => {
    expect(linesFromPick(setPickQuantity(pickFromLines(lines), "White", "M", 0), ["S", "M"])).toHaveLength(2);
    expect(linesFromPick({ colors: ["Black"], quantities: { Black: { "": 4 } } }, [])).toEqual([{ color: "Black", size: "", quantity: 4 }]);
  });
  it("reads typed quantities", () => {
    expect(["", "0", "12", "1a2", "-5", "99999999"].map(parseQuantity)).toEqual([0, 0, 12, 12, 5, 9999]);
  });
});
