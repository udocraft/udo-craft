/** One size and colour of a design with its quantity: one line of the order. */
export interface VariantLine {
  color: string;
  size: string;
  quantity: number;
}

/**
 * Several sizes and colours of one design. `colors` are the chosen ones, in the order they were
 * picked. Quantities of a colour that was switched off are kept, so switching it on again brings
 * them back; they do not count until then.
 */
export interface VariantPick {
  colors: string[];
  quantities: Record<string, Record<string, number>>;
}

/** Size of products that come in one size. */
export const ONE_SIZE = "";
export const MAX_QUANTITY = 9999;

/** Reads what was typed: digits only, empty counts as zero. */
export function parseQuantity(text: string): number {
  return Math.min(MAX_QUANTITY, Number(text.replace(/\D/g, "").slice(0, 6)) || 0);
}

export function pickFromLines(lines: readonly VariantLine[]): VariantPick {
  const pick: VariantPick = { colors: [], quantities: {} };
  for (const { color, size, quantity } of lines) {
    if (!pick.colors.includes(color)) pick.colors.push(color);
    const sizes = (pick.quantities[color] ??= {});
    if (quantity > 0) sizes[size] = (sizes[size] ?? 0) + quantity;
  }
  return pick;
}

export function linesFromPick(pick: VariantPick, sizes: readonly string[]): VariantLine[] {
  const all = sizes.length > 0 ? sizes : [ONE_SIZE];
  return pick.colors.flatMap((color) =>
    all.map((size) => ({ color, size, quantity: pick.quantities[color]?.[size] ?? 0 })).filter((l) => l.quantity > 0),
  );
}

export function setPickQuantity(pick: VariantPick, color: string, size: string, quantity: number): VariantPick {
  return { ...pick, quantities: { ...pick.quantities, [color]: { ...pick.quantities[color], [size]: quantity } } };
}

/** Switches a colour on or off. The last one stays on: an order needs a colour. */
export function togglePickColor(pick: VariantPick, color: string): VariantPick {
  if (!pick.colors.includes(color)) return { ...pick, colors: [...pick.colors, color] };
  if (pick.colors.length === 1) return pick;
  return { ...pick, colors: pick.colors.filter((c) => c !== color) };
}

export function totalQuantity(lines: readonly VariantLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}
