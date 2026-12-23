import { describe, expect, it } from "vitest";
import {
  canTransitionLead,
  discountPctForQty,
  discountQuantities,
  nextDiscountTier,
  printLayerUnitCents,
  priceOrderLine,
  type PrintPricingRow,
} from "@udo/shared";

// Pricing and status rules live in packages/shared/src/orders.ts and are used by
// the storefront, the public order API and the admin. These tests pin them down.

describe("discountPctForQty", () => {
  it.each([
    [1, 0],
    [9, 0],
    [10, 5],
    [49, 5],
    [50, 12],
    [99, 12],
    [100, 15],
  ])("default grid: quantity %i gets %i%%", (quantity, expected) => {
    expect(discountPctForQty([], quantity)).toBe(expected);
  });

  it("uses the product's own grid when present", () => {
    const grid = [{ qty: 10, discount_pct: 5 }, { qty: 50, discount_pct: 10 }];
    expect(discountPctForQty(grid, 50)).toBe(10);
    expect(discountPctForQty(grid, 9)).toBe(0);
  });

  it("ignores malformed grid rows", () => {
    expect(discountPctForQty([{ qty: "x", discount_pct: 50 }], 100)).toBe(15);
  });
});

const pricing: PrintPricingRow[] = [
  { print_type: "dtf", size_label: "A4", qty_tiers: [{ min_qty: 1, price_cents: 15000 }, { min_qty: 50, price_cents: 9000 }] },
];

describe("printLayerUnitCents", () => {
  it("picks the tier for the quantity", () => {
    expect(printLayerUnitCents({ type: "dtf", sizeLabel: "A4" }, 10, pricing)).toBe(15000);
    expect(printLayerUnitCents({ type: "dtf", sizeLabel: "A4" }, 60, pricing)).toBe(9000);
  });

  it("charges nothing for combo children, unknown sizes or missing size", () => {
    expect(printLayerUnitCents({ type: "dtf", sizeLabel: "A4", isComboChild: true }, 10, pricing)).toBe(0);
    expect(printLayerUnitCents({ type: "dtf", sizeLabel: "A3" }, 10, pricing)).toBe(0);
    expect(printLayerUnitCents({ type: "dtf" }, 10, pricing)).toBe(0);
  });
});

describe("priceOrderLine", () => {
  it("includes print cost in the line total", () => {
    const line = priceOrderLine({
      basePriceCents: 40000,
      quantity: 10,
      layers: [{ type: "dtf", sizeLabel: "A4" }],
      printPricing: pricing,
    });
    expect(line).toEqual({ unitPriceCents: 38000, printCostCents: 15000, discountPct: 5, lineTotalCents: 530000 });
  });

  it("returns whole cents", () => {
    const line = priceOrderLine({ basePriceCents: 33333, quantity: 10 });
    expect(Number.isInteger(line.unitPriceCents)).toBe(true);
    expect(Number.isInteger(line.lineTotalCents)).toBe(true);
  });
});

describe("one design in several sizes and colours", () => {
  const layers = [{ type: "dtf", sizeLabel: "A4", side: "front", url: "https://x/logo.png" }];
  const line = (quantity: number, over = {}) => ({ productId: "p1", quantity, designGroupId: "g1", layers, ...over });

  it("counts together for the discount and the print price", () => {
    const [discountQuantity] = discountQuantities([line(20), line(30)]);
    expect(discountQuantity).toBe(50);
    expect(priceOrderLine({ basePriceCents: 40000, quantity: 20, discountQuantity, layers, printPricing: pricing }))
      .toEqual({ unitPriceCents: 35200, printCostCents: 9000, discountPct: 12, lineTotalCents: 884000 });
  });

  it("does not trust a group id across products or different prints, and ignores a missing one", () => {
    expect(discountQuantities([line(20), line(30, { productId: "p2" })])).toEqual([20, 30]);
    expect(discountQuantities([line(20), line(30, { layers: [{ ...layers[0], url: "https://x/other.png" }] })])).toEqual([20, 30]);
    expect(discountQuantities([line(20, { designGroupId: undefined }), line(30, { designGroupId: undefined })])).toEqual([20, 30]);
  });

  it("tells how many more units reach the next discount", () => {
    expect(nextDiscountTier([], 0)).toEqual({ missing: 10, discountPct: 5 });
    expect(nextDiscountTier([], 10)).toEqual({ missing: 40, discountPct: 12 });
    expect(nextDiscountTier([], 100)).toBeNull();
  });
});

describe("canTransitionLead", () => {
  it("allows the normal flow and corrections", () => {
    expect(canTransitionLead("new", "in_progress")).toBe(true);
    expect(canTransitionLead("production", "in_progress")).toBe(true);
    expect(canTransitionLead("archived", "new")).toBe(true);
  });

  it("blocks moves back to draft and out of archive to completed", () => {
    expect(canTransitionLead("new", "draft")).toBe(false);
    expect(canTransitionLead("archived", "completed")).toBe(false);
    expect(canTransitionLead("new", "bogus")).toBe(false);
  });
});
