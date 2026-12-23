import type { PrintLayer } from "@udo/shared";

interface PrintSizeRow { size_label: string; size_min_cm: number; size_max_cm: number }
interface PrintPriceRow extends PrintSizeRow { print_type: string; qty_tiers: { min_qty: number; price_cents: number }[] }

const middle = (row: PrintSizeRow) => (row.size_min_cm + row.size_max_cm) / 2;

/** The size nearest to a width in cm; the smallest one when no width is known. */
export function closestSizeToCm<T extends PrintSizeRow>(rows: T[], cm: number | null): T | null {
  if (rows.length === 0) return null;
  const distance = (row: T) => (cm === null ? middle(row) : Math.abs(middle(row) - cm));
  return rows.reduce((best, row) => (distance(row) < distance(best) ? row : best));
}

/** The price tier for a print of this size on the canvas; null when it cannot be told. */
export function closestPrintSize<T extends PrintSizeRow>(rows: T[], sizePx: number, pxPerMm: number): T | null {
  if (!(sizePx > 0) || !(pxPerMm > 0)) return null;
  return closestSizeToCm(rows, sizePx / (pxPerMm * 10));
}

/** Sizes of a print type that can be bought, smallest first. */
export function sizesForType<T extends PrintPriceRow>(type: string, rows: T[]): T[] {
  return rows.filter((row) => row.print_type === type && row.qty_tiers?.length > 0).sort((a, b) => middle(a) - middle(b));
}

/** Price of one print at this quantity; null when the size has no prices. */
export function sizeUnitCents(row: Pick<PrintPriceRow, "qty_tiers">, quantity: number): number | null {
  const tiers = [...row.qty_tiers].sort((a, b) => b.min_qty - a.min_qty);
  return (tiers.find((tier) => quantity >= tier.min_qty) ?? tiers[tiers.length - 1])?.price_cents ?? null;
}

export function withPrintSize(layer: PrintLayer, row: PrintPriceRow, quantity: number): PrintLayer {
  return { ...layer, sizeLabel: row.size_label, sizeMinCm: row.size_min_cm, sizeMaxCm: row.size_max_cm, priceCents: sizeUnitCents(row, quantity) ?? undefined };
}

const layerCm = (layer: PrintLayer) =>
  layer.sizeMinCm != null && layer.sizeMaxCm != null ? (layer.sizeMinCm + layer.sizeMaxCm) / 2 : null;

/** Another print type, at the size nearest to the current one: the order never stops at a size that was already chosen. */
export function withPrintType(layer: PrintLayer, type: string, rows: PrintPriceRow[], quantity: number): PrintLayer {
  const next = { ...layer, type } as PrintLayer;
  const row = closestSizeToCm(sizesForType(type, rows), layerCm(layer));
  return row ? withPrintSize(next, row, quantity) : { ...next, sizeLabel: undefined, sizeMinCm: undefined, sizeMaxCm: undefined, priceCents: undefined };
}

/**
 * Gives every print a size from the current price list. A print may have none (added before the
 * prices arrived) or an old one (a saved design whose size was removed since), which would cost 0.
 * A type that is no longer sold is left without a size, so the customer is asked. The same array
 * is returned when nothing changes.
 */
export function repairPrintSizes(layers: PrintLayer[], rows: PrintPriceRow[], quantity: number): PrintLayer[] {
  if (rows.length === 0) return layers;
  let changed = false;
  const next = layers.map((layer) => {
    const sizes = sizesForType(layer.type, rows);
    if (sizes.length === 0 ? !layer.sizeLabel : sizes.some((row) => row.size_label === layer.sizeLabel)) return layer;
    changed = true;
    return withPrintType(layer, layer.type, rows, quantity);
  });
  return changed ? next : layers;
}

/** "8–10 cm" in the customer's language. A size with a name of its own ("A4") keeps it. */
export function printSizeText(row: PrintSizeRow, locale: string): { title: string; range: string | null } {
  const cm = new Intl.NumberFormat(locale, { style: "unit", unit: "centimeter" });
  const range = row.size_max_cm > row.size_min_cm ? `${row.size_min_cm}–${cm.format(row.size_max_cm)}` : cm.format(row.size_max_cm);
  if (/^\s*\d+([.,]\d+)?\s*([-–]\s*\d+([.,]\d+)?\s*)?(см|cm)?\s*$/i.test(row.size_label)) return { title: range, range: null };
  return { title: row.size_label, range: row.size_max_cm > 0 ? range : null };
}
