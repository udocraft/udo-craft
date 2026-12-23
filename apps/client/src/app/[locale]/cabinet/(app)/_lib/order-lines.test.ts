import { expect, it } from "vitest";
import { cartDesigns } from "@/lib/cart-designs";
import { orderLines } from "./order-lines";

const item = (extra: object) => ({ id: "i", product_id: "p", size: "M", color: "Black", quantity: 2, unit_price_cents: 100, print_cost_cents: 50, ...extra });

it("shows the sizes of one design together, with the price that was ordered", () => {
  const meta = { product_name: "Hoodie", design_group_id: "g" };
  const designs = cartDesigns(orderLines([item({ technical_metadata: meta }), item({ size: "L", quantity: 3, technical_metadata: meta }), item({ technical_metadata: null, unit_price_cents: null, print_cost_cents: null })]));
  expect(designs.map((d) => [d.lines.length, d.totalCents, d.lines[0].productName])).toEqual([[2, 750, "Hoodie"], [1, 0, ""]]);
});
