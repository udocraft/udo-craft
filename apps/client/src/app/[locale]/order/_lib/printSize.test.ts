import { describe, expect, it } from "vitest";
import type { PrintLayer } from "@udo/shared";
import { nextBuyStep } from "./buyStep";
import { closestPrintSize, printSizeText, repairPrintSizes, sizesForType, withPrintType } from "./printSize";

const rows = [[8, 10], [15, 20], [25, 30], [35, 40], [40, 50]].map(([a, b]) => ({ size_label: `${a}-${b}`, size_min_cm: a, size_max_cm: b }));

describe("closestPrintSize", () => {
  it("matches the real size of the print", () => {
    // 0.5 px per mm: 45 px is 9 cm, 137 px is 27.4 cm
    expect(closestPrintSize(rows, 45, 0.5)?.size_label).toBe("8-10");
    expect(closestPrintSize(rows, 137, 0.5)?.size_label).toBe("25-30");
    expect(closestPrintSize(rows, 260, 0.5)?.size_label).toBe("40-50");
  });
  it("cannot tell without prices or a scale", () => {
    expect(closestPrintSize([], 45, 0.5)).toBeNull();
    expect(closestPrintSize(rows, 45, 0)).toBeNull();
    expect(closestPrintSize(rows, 0, 0.5)).toBeNull();
  });
});

const tiers = [{ min_qty: 1, price_cents: 20000 }, { min_qty: 10, price_cents: 15000 }];
const row = (print_type: string, size_label: string, size_min_cm: number, size_max_cm: number, qty_tiers = tiers) => ({ print_type, size_label, size_min_cm, size_max_cm, qty_tiers });
const prices = [row("dtf", "8-10см", 8, 10), row("dtf", "25-30см", 25, 30), row("embroidery", "11-15см", 11, 15), row("embroidery", "21-28см", 21, 28), row("patch", "A5", 15, 21, [])];
const print = (patch: Partial<PrintLayer>) => ({ id: "1", type: "dtf", side: "front", url: "", ...patch }) as PrintLayer;
const big = print({ sizeLabel: "25-30см", sizeMinCm: 25, sizeMaxCm: 30 });

describe("print type and size", () => {
  it("keeps the nearest size when the print type changes, so the order can go on", () => {
    const next = withPrintType(big, "embroidery", prices, 10);
    expect(next).toMatchObject({ type: "embroidery", sizeLabel: "21-28см", priceCents: 15000 });
    expect(nextBuyStep({ sizes: [], selectedSize: "", layers: [next] })).toEqual({ step: "ready" });
  });
  it("offers only sizes that have a price", () => {
    expect(sizesForType("patch", prices)).toEqual([]);
    expect(sizesForType("dtf", prices).map((r) => r.size_label)).toEqual(["8-10см", "25-30см"]);
  });
  it("gives a size to prints that have none or an old one", () => {
    const old = print({ sizeLabel: "28-32см", sizeMinCm: 28, sizeMaxCm: 32 });
    expect(repairPrintSizes([print({}), old], prices, 1).map((l) => l.sizeLabel)).toEqual(["8-10см", "25-30см"]);
  });
  it("asks again when the print type is no longer sold", () => {
    expect(repairPrintSizes([print({ type: "patch", sizeLabel: "A5" })], prices, 1)[0].sizeLabel).toBeUndefined();
  });
  it("changes nothing when all is well or the prices are not loaded", () => {
    const layers = [big];
    expect(repairPrintSizes(layers, prices, 1)).toBe(layers);
    expect(repairPrintSizes(layers, [], 1)).toBe(layers);
  });
  it("writes a range in the customer's language and keeps a size's own name", () => {
    expect(printSizeText(prices[0], "en")).toEqual({ title: "8–10 cm", range: null });
    expect(printSizeText(prices[4], "en")).toEqual({ title: "A5", range: "15–21 cm" });
  });
});
