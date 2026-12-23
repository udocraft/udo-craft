/** The fields of a cart line that every cart view has. */
interface CartLine {
  /** Shared by the sizes and colours of one design. Lines saved before this existed have none. */
  designGroupId?: string;
  quantity: number;
  unitPriceCents: number;
  printCostCents: number;
}

export interface CartDesign<T extends CartLine> {
  /** Position of the first line in the cart; used to edit or remove the design. */
  index: number;
  lines: T[];
  quantity: number;
  productCents: number;
  printCents: number;
  totalCents: number;
}

/** The cart stores one line per size and colour; people see, edit and remove whole designs. */
export function cartDesigns<T extends CartLine>(cart: readonly T[]): CartDesign<T>[] {
  const designs: CartDesign<T>[] = [];
  const byGroup = new Map<string, CartDesign<T>>();
  cart.forEach((line, index) => {
    let design = line.designGroupId ? byGroup.get(line.designGroupId) : undefined;
    if (!design) {
      design = { index, lines: [], quantity: 0, productCents: 0, printCents: 0, totalCents: 0 };
      designs.push(design);
      if (line.designGroupId) byGroup.set(line.designGroupId, design);
    }
    design.lines.push(line);
    design.quantity += line.quantity;
    design.productCents += line.unitPriceCents * line.quantity;
    design.printCents += line.printCostCents * line.quantity;
    design.totalCents = design.productCents + design.printCents;
  });
  return designs;
}

/** All lines of the design that the line at `index` belongs to. */
export function designAt<T extends CartLine>(cart: readonly T[], index: number): T[] {
  const line = cart[index];
  if (!line) return [];
  return line.designGroupId ? cart.filter((l) => l.designGroupId === line.designGroupId) : [line];
}

/** Replaces the design at `index` with new lines, in the same place. No lines removes it. */
export function replaceDesign<T extends CartLine>(cart: readonly T[], index: number, lines: readonly T[]): T[] {
  const old = new Set(designAt(cart, index));
  return cart.flatMap((line, i) => (i === index ? [...lines] : old.has(line) ? [] : [line]));
}

/** "Black: S × 5, M × 10" for each colour of a design. */
export function describeVariants(lines: readonly { color?: string; size: string; quantity: number }[]): string[] {
  const byColor = new Map<string, string[]>();
  for (const { color = "", size, quantity } of lines) {
    byColor.set(color, [...(byColor.get(color) ?? []), size ? `${size} × ${quantity}` : `× ${quantity}`]);
  }
  return [...byColor].map(([color, sizes]) => (color ? `${color}: ${sizes.join(", ")}` : sizes.join(", ")));
}
