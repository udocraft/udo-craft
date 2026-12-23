import { describe, expect, it } from "vitest";
import { fillContact, profileFrom } from "./profile";

describe("profileFrom", () => {
  it("shows what was saved, not what the last order said", () => {
    expect(profileFrom({ contact_name: "New name", phone: "" }, { name: "Old name", phone: "123", company: "ACME" }))
      .toEqual({ name: "New name", phone: "", company: "ACME", edrpou: "", social: "" });
  });
  it("copes with no data at all", () => {
    expect(profileFrom(null, undefined).name).toBe("");
  });
});

describe("fillContact", () => {
  const empty = { name: "", email: "", phone: "", company: "", edrpou: "", socialNetwork: "telegram", socialHandle: "", delivery: "pickup" };
  const profile = { name: "Ira", phone: "050", company: "ACME", edrpou: "1", social: "instagram:@ira" };
  it("fills empty fields and leaves the rest of the form alone", () => {
    expect(fillContact(empty, profile, "a@b.c")).toEqual({ name: "Ira", email: "a@b.c", phone: "050", company: "ACME", edrpou: "1", socialNetwork: "instagram", socialHandle: "@ira", delivery: "pickup" });
  });
  it("never replaces what the customer typed", () => {
    expect(fillContact({ ...empty, name: "Typed", socialHandle: "@me" }, profile, "a@b.c")).toMatchObject({ name: "Typed", socialNetwork: "telegram", socialHandle: "@me" });
  });
  it("keeps a link whole", () => {
    expect(fillContact(empty, { ...profile, social: "https://t.me/ira" }, "").socialHandle).toBe("https://t.me/ira");
  });
});
