/** What an order line says about the product and its prints, whichever way the order was made. */

import { PRINT_TYPES } from "@udo/shared";

export const SIDE_LABELS: Record<string, string> = { front: "Перед", back: "Зад", left: "Ліво", right: "Право" };

interface StoredLayer {
  type?: string;
  side?: string;
  kind?: string;
  url?: string;
  uploadedUrl?: string;
  sizeLabel?: string;
  textContent?: string;
  textFont?: string;
  textColor?: string;
}

export interface OrderLine {
  id: string;
  product_id?: string | null;
  /** Added by the server for lines that did not store the name. */
  product_name?: string;
  quantity: number;
  size?: string;
  color?: string;
  unit_price_cents?: number;
  print_cost_cents?: number;
  custom_print_url?: string;
  technical_metadata?: object | null;
}

const meta = (line: OrderLine) => (line.technical_metadata ?? {}) as Record<string, unknown>;
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : undefined);

export function storedProductName(line: OrderLine): string | undefined {
  return text(meta(line).product_name) ?? text(meta(line).keycrm_product_name);
}

export function lineName(line: OrderLine): string {
  return storedProductName(line) ?? text(line.product_name) ?? "Товар";
}

export const lineNote = (line: OrderLine) => text(meta(line).item_note);

export const lineDetails = (line: OrderLine) => [text(line.color), text(line.size)].filter(Boolean).join(" / ");

/** Price of one unit with its prints, and of the whole line. */
export function linePrice(line: OrderLine) {
  const unitCents = Number(line.unit_price_cents ?? meta(line).unit_price_cents ?? 0) + Number(line.print_cost_cents ?? meta(line).print_cost_cents ?? 0);
  return { unitCents, totalCents: unitCents * line.quantity };
}

export interface LinePrint {
  side: string;
  /** Method and size, e.g. "DTF · A4". */
  method: string;
  /** Words and look of a text print. */
  text?: string;
  /** The print file. */
  url?: string;
}

/** Every print of the line. Old orders only have one file and no details. */
export function linePrints(line: OrderLine): LinePrint[] {
  const layers = Array.isArray(meta(line).layers) ? (meta(line).layers as StoredLayer[]) : [];
  if (layers.length === 0) return line.custom_print_url ? [{ side: "Принт", method: "", url: line.custom_print_url }] : [];
  return layers.map((layer) => {
    // Files picked in the browser leave a blob: address behind, which opens nowhere else.
    const url = [layer.uploadedUrl, layer.url].find((u) => u && /^https?:/.test(u));
    return {
      side: SIDE_LABELS[layer.side ?? ""] ?? layer.side ?? "Принт",
      method: [PRINT_TYPES.find((p) => p.id === layer.type)?.label ?? layer.type?.toUpperCase(), layer.sizeLabel].filter(Boolean).join(" · "),
      text: layer.kind === "text" ? [`«${layer.textContent ?? ""}»`, layer.textFont, layer.textColor].filter(Boolean).join(", ") : undefined,
      url: layer.kind === "text" ? undefined : url,
    };
  });
}
