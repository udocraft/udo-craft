import type { OrderItem } from "./cabinet";

/** The same short number the manager sees. */
export const orderNumber = (id: string) => id.slice(0, 8).toUpperCase();

/** Items of a saved order in the shape of cart lines, so an order reads like the cart it came from. */
export function orderLines(items: readonly OrderItem[]) {
  return items.map((item) => ({
    productName: item.technical_metadata?.product_name ?? "",
    productImage: item.technical_metadata?.product_image_url,
    mockupUploadedUrl: item.mockup_url,
    printUrl: item.custom_print_url,
    size: item.size ?? "",
    color: item.color ?? "",
    quantity: item.quantity,
    // Old orders have no unit price: 0 means "not known", and no price is shown for them.
    unitPriceCents: item.unit_price_cents ?? 0,
    printCostCents: item.print_cost_cents ?? 0,
    designGroupId: item.technical_metadata?.design_group_id,
  }));
}
