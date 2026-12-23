import { describe, expect, it } from "vitest";
import type { ProductVariantSku } from "@udo/shared";
import { contactFromCustomer } from "./contact";
import { lineName, linePrice, linePrints } from "./order-items";
import { productionLines } from "./production-lines";

const line = {
  id: "i1", product_id: "p1", quantity: 10, size: "L", color: "Чорний", unit_price_cents: 38000, print_cost_cents: 15000,
  technical_metadata: {
    product_name: "Реглан", item_note: "без бірки",
    layers: [
      { type: "dtf", side: "front", sizeLabel: "A4", url: "blob:http://x/1", uploadedUrl: "https://x/logo.png" },
      { type: "embroidery", side: "back", kind: "text", textContent: "TEAM", textFont: "Montserrat", textColor: "#ffffff", url: "" },
    ],
  },
};

describe("order lines", () => {
  it("counts the print in the price", () => {
    expect(linePrice(line)).toEqual({ unitCents: 53000, totalCents: 530000 });
  });
  it("lists every print, and never a file that lives only in someone's browser", () => {
    expect(linePrints(line)).toEqual([
      { side: "Перед", method: "DTF · A4", text: undefined, url: "https://x/logo.png" },
      { side: "Зад", method: "Вишивка", text: "«TEAM», Montserrat, #ffffff", url: undefined },
    ]);
    expect(linePrints({ ...line, technical_metadata: { layers: [{ url: "blob:http://x/1", side: "front" }] } })[0].url).toBeUndefined();
  });
  it("shows old orders: one file, the name looked up by the server", () => {
    const old = { id: "i2", quantity: 1, custom_print_url: "https://x/old.png", product_name: "Базова", technical_metadata: null };
    expect(lineName(old)).toBe("Базова");
    expect(linePrints(old)).toEqual([{ side: "Принт", method: "", url: "https://x/old.png" }]);
  });
});

describe("productionLines", () => {
  const skus = [
    { id: "s1", product_id: "p1", size: "M", color_name: "Чорний", sku: "R-M" },
    { id: "s2", product_id: "p1", size: "l", color_name: "чорний", sku: "R-L" },
  ] as ProductVariantSku[];
  it("carries the size, colour, prints and note, and finds the SKU", () => {
    expect(productionLines([line], skus, "2027-01-15")).toEqual([{
      variant_sku_id: "s2", product_id: "p1", quantity: 10, due_date: "2027-01-15",
      comment: "Чорний / L; Перед · DTF · A4; Зад · Вишивка · «TEAM», Montserrat, #ffffff; без бірки",
    }]);
  });
  it("leaves the SKU open when none fits, and drops a deadline that is not a date", () => {
    expect(productionLines([{ ...line, size: "XXL" }], skus, "до свят")[0]).toMatchObject({ variant_sku_id: "", due_date: "" });
  });
});

describe("contactFromCustomer", () => {
  const networks = ["Instagram", "Telegram"];
  it("splits the network from the name, in both stored forms", () => {
    expect(contactFromCustomer({ name: "Ira", social_channel: "Telegram:@ira" }, networks)).toMatchObject({ name: "Ira", socialNetwork: "Telegram", socialHandle: "@ira" });
    expect(contactFromCustomer({ social_channel: "Instagram: @ira" }, networks).socialHandle).toBe("@ira");
  });
  it("keeps the form's own choice when the order says nothing", () => {
    const contact = contactFromCustomer({ social_channel: "@ira", delivery: "courier" }, networks);
    expect(contact.socialHandle).toBe("@ira");
    expect(contact).not.toHaveProperty("socialNetwork");
    expect(contact).not.toHaveProperty("delivery");
  });
});
