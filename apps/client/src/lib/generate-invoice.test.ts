import { describe, expect, it } from "vitest";
import { invoiceRow } from "./generate-invoice";

describe("invoiceRow", () => {
  it("charges what the order charges: the discount once, the print for every unit", () => {
    expect(invoiceRow({ quantity: 10, listPriceCents: 40000, unitPriceCents: 38000, printCostCents: 15000 }))
      .toEqual({ unitCents: 53000, listCents: 55000, discountPct: 5, totalCents: 530000 });
  });
  it("shows no discount when the list price is unknown", () => {
    expect(invoiceRow({ quantity: 50, unitPriceCents: 35200 })).toMatchObject({ discountPct: 0, totalCents: 1760000 });
  });
});
