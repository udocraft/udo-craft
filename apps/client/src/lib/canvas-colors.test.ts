import { describe, expect, it } from "vitest";
import { INK_BLACK, INK_WHITE, inkDisappears, readableInk } from "./canvas-colors";

describe("readableInk", () => {
  it("turns black text white on dark garments", () => {
    expect(readableInk(INK_BLACK, "#1a1a1a")).toBe(INK_WHITE);
    expect(readableInk("#2c3e50", "#1a1a1a")).toBe(INK_WHITE);
  });
  it("keeps colours that can be seen", () => {
    expect(readableInk(INK_BLACK, "#f0f0f0")).toBe(INK_BLACK);
    expect(readableInk("#e74c3c", "#1a1a1a")).toBe("#e74c3c");
  });
  it("turns white text black on white garments", () => {
    expect(readableInk(INK_WHITE, "#ffffff")).toBe(INK_BLACK);
  });
  it("leaves the colour alone when the garment colour is unknown", () => {
    expect(readableInk(INK_BLACK, undefined)).toBe(INK_BLACK);
    expect(readableInk(INK_BLACK, "black")).toBe(INK_BLACK);
  });
});

describe("inkDisappears", () => {
  it("finds text that cannot be seen on the garment", () => {
    expect(inkDisappears(INK_WHITE, "#f0f0f0")).toBe(true);
    expect(inkDisappears(INK_BLACK, "#1a1a1a")).toBe(true);
  });
  it("accepts everything else, and unknown colours", () => {
    expect(inkDisappears(INK_WHITE, "#1a1a1a")).toBe(false);
    expect(inkDisappears(INK_WHITE, undefined)).toBe(false);
  });
});
