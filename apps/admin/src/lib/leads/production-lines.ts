import type { ProductVariantSku } from "@udo/shared";
import { lineDetails, lineNote, linePrints, type OrderLine } from "./order-items";

export interface ProductionLineForm {
  variant_sku_id: string;
  product_id: string;
  quantity: number;
  due_date: string;
  comment: string;
}

export const EMPTY_LINE: ProductionLineForm = { variant_sku_id: "", product_id: "", quantity: 1, due_date: "", comment: "" };

const same = (a?: string | null, b?: string | null) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

/** Production lines for an order: what to sew, how many, and what to print on it. */
export function productionLines(items: OrderLine[], skus: ProductVariantSku[], deadline?: string): ProductionLineForm[] {
  return items.map((item) => {
    const sku = skus.find((s) => s.product_id === item.product_id && same(s.size, item.size) && same(s.color_name, item.color));
    const prints = linePrints(item).map((p) => [p.side, p.method, p.text].filter(Boolean).join(" · "));
    return {
      variant_sku_id: sku?.id ?? "",
      product_id: item.product_id ?? "",
      quantity: item.quantity,
      due_date: /^\d{4}-\d{2}-\d{2}$/.test(deadline ?? "") ? deadline! : "",
      comment: [lineDetails(item), ...prints, lineNote(item)].filter(Boolean).join("; "),
    };
  });
}
