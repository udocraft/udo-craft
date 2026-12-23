import { describe, expect, it } from "vitest";
import type { PrintLayer } from "@udo/shared";
import { nextBuyStep } from "./buyStep";

const layer = (id: string, sizeLabel?: string) => ({ id, sizeLabel }) as PrintLayer;

describe("nextBuyStep", () => {
  it("asks for the garment size first", () => {
    expect(nextBuyStep({ sizes: ["S", "M"], selectedSize: "", layers: [layer("1")] })).toEqual({ step: "size" });
  });
  it("skips the garment size for one-size products", () => {
    expect(nextBuyStep({ sizes: [], selectedSize: "", layers: [] })).toEqual({ step: "ready" });
    expect(nextBuyStep({ sizes: null, selectedSize: "", layers: [] })).toEqual({ step: "ready" });
  });
  it("points at the first print without a size", () => {
    expect(nextBuyStep({ sizes: ["M"], selectedSize: "M", layers: [layer("1", "10"), layer("2")] })).toEqual({ step: "printSize", layer: layer("2") });
  });
  it("asks for quantities, not for one size, when several are ordered", () => {
    expect(nextBuyStep({ sizes: ["S", "M"], selectedSize: "", layers: [], multi: true, quantity: 0 })).toEqual({ step: "quantity" });
    expect(nextBuyStep({ sizes: ["S", "M"], selectedSize: "", layers: [], multi: true, quantity: 3 })).toEqual({ step: "ready" });
  });
  it("is ready when everything is chosen", () => {
    expect(nextBuyStep({ sizes: ["M"], selectedSize: "M", layers: [layer("1", "10")] })).toEqual({ step: "ready" });
  });
});
