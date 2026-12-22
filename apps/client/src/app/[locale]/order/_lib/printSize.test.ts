import { describe, expect, it } from "vitest";
import { closestPrintSize } from "./printSize";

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
