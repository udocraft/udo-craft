import { describe, expect, it } from "vitest";
import { hasContact, withCurrentFieldNames } from "./customer-data";

describe("hasContact", () => {
  it("accepts any single contact and rejects none", () => {
    expect(hasContact({ name: "Ira", phone: "+380501112233" })).toBe(true);
    expect(hasContact({ name: "Ira", email: "ira@example.com" })).toBe(true);
    expect(hasContact({ name: "Ira", social_channel: "Instagram: ira" })).toBe(true);
    expect(hasContact({ name: "Ira", phone: " ", email: "" })).toBe(false);
  });
});

describe("withCurrentFieldNames", () => {
  it("shows the address and files of older staff orders", () => {
    const lead = { id: "1", customer_data: { name: "Ira", nova_poshta_details: "Київ, 5", extra_files: ["a.pdf"] } };
    expect(withCurrentFieldNames(lead).customer_data).toEqual({ name: "Ira", delivery_details: "Київ, 5", attachments: ["a.pdf"] });
  });
  it("keeps a newer value and leaves other orders untouched", () => {
    expect(withCurrentFieldNames({ customer_data: { delivery_details: "Львів", nova_poshta_details: "Київ" } }).customer_data).toMatchObject({ delivery_details: "Львів" });
    const lead = { customer_data: { name: "Ira" } };
    expect(withCurrentFieldNames(lead)).toBe(lead);
  });
});
