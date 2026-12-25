import { describe, expect, it } from "vitest";
import { CompanySchema } from "@udo/shared/company-schema";
import { DEFAULT_COMPANY, directionsUrl, formatHours, invoiceSupplier, isIban, isPhone, tidyIban, tidyPhone, type CompanyProfile } from "@udo/shared/company";

// A published sample account, not a real customer's.
const IBAN = "UA213223130000026007233566001";
const entity = DEFAULT_COMPANY.entities[0];
const errors = (patch: Partial<CompanyProfile>) => {
  const result = CompanySchema.safeParse({ ...DEFAULT_COMPANY, ...patch });
  return result.success ? [] : result.error.issues.map((i) => i.path.join("."));
};

describe("checks", () => {
  it("refuses the phone number the site used to show: one digit too many", () => {
    expect(isPhone("+380 63 070 33 072")).toBe(false);
    expect(isPhone("+380 63 000 00 00")).toBe(true);
    expect(isPhone("063 000 00 00")).toBe(false);
    expect(isPhone("+48 22 000 00 00")).toBe(true);
  });
  it("refuses an IBAN with one wrong or missing digit", () => {
    expect(isIban(IBAN)).toBe(true);
    expect(isIban("UA21 3223 1300 0002 6007 2335 6600 1")).toBe(true);
    expect(isIban(IBAN.replace("6001", "6002"))).toBe(false);
    expect(isIban(IBAN.slice(0, -1))).toBe(false);
  });
});

describe("tidying", () => {
  it("completes a Ukrainian number however it is written", () => {
    for (const phone of ["0630000000", "063 000 00 00", "(063) 000-00-00", "380630000000", "+380630000000", "\u202a+380 63 000 00 00\u202c"]) {
      expect(tidyPhone(phone)).toBe("+380 63 000 00 00");
    }
  });
  it("does not guess at other numbers", () => {
    for (const phone of ["+48 22 000 00 00", "063 000 00 0", "+0630000000", "+380 63 070 33 072", "63 000 00 00", "дзвоніть", ""]) expect(tidyPhone(phone)).toBe(phone);
  });
  it("corrects the look of an IBAN, never its digits", () => {
    expect(tidyIban(" u\u0430 21 3223 1300 0002 6007 2335 66001\u200b")).toBe(IBAN);
    expect(isIban(tidyIban(IBAN.replace("6001", "6002")))).toBe(false);
  });
});

describe("CompanySchema", () => {
  it("saves tidy values and drops rows left empty", () => {
    const saved = CompanySchema.parse({
      ...DEFAULT_COMPANY, phones: ["", "063 000 00 00", " "], emails: ["", "hi@u-do-craft.store"],
      socials: [{ network: "facebook", url: "" }, DEFAULT_COMPANY.socials[0]],
      entities: [{ ...entity, code: "1234 567 890", iban: "U\u0410" + IBAN.slice(2) }],
    });
    expect(saved.phones).toEqual(["+380 63 000 00 00"]);
    expect(saved.emails).toEqual(["hi@u-do-craft.store"]);
    expect(saved.socials).toEqual([DEFAULT_COMPANY.socials[0]]);
    expect(saved.entities[0]).toMatchObject({ code: "1234567890", iban: IBAN });
  });
  it("accepts the defaults", () => expect(errors({})).toEqual([]));
  it("wants exactly one entity for invoices", () => {
    expect(errors({ entities: [] })).toEqual(["entities"]);
    expect(errors({ entities: [entity, entity] })).toEqual(["entities"]);
    expect(errors({ entities: [entity, { ...entity, forInvoices: false, iban: IBAN, code: "12345678" }] })).toEqual([]);
  });
  it("names the wrong field", () => {
    expect(errors({ phones: ["+380 63 000 00 00", "123"] })).toEqual(["phones.1"]);
    expect(errors({ phones: ["", "123"], emails: ["", "hi@"] })).toEqual(["phones.1", "emails.1"]);
    expect(errors({ entities: [{ ...entity, code: "123456789", iban: IBAN.replace("6001", "6002") }] })).toEqual(["entities.0.code", "entities.0.iban"]);
    expect(errors({ socials: [{ network: "instagram", url: "javascript:alert(1)" }] })).toEqual(["socials.0.url"]);
    expect(errors({ hours: [{ from: 1, to: 5, open: "18:00", close: "10:00" }] })).toEqual(["hours.0.close"]);
  });
  it("takes a new place only with its own picture, from the project's storage", () => {
    const location = { lat: 50.45, lng: 30.52 };
    expect(errors({ location })).toEqual(["mapImage"]);
    expect(errors({ location, mapImage: "https://example.com/map.webp" })).toEqual(["mapImage"]);
    expect(errors({ location, mapImage: "https://x.supabase.co/storage/v1/object/public/product-images/a/map.webp" })).toEqual([]);
  });
});

describe("texts", () => {
  it("shows hours in the visitor's language", () => {
    expect(formatHours(DEFAULT_COMPANY.hours, "en").replace(/\u2060/g, "")).toBe("Mon–Thu\u00a010:00–18:00, Fri\u00a010:00–16:00");
    expect(formatHours([], "en")).toBe("");
  });
  it("prints only the supplier details that are filled in, of the entity that issues invoices", () => {
    expect(invoiceSupplier(DEFAULT_COMPANY)).toEqual({ lines: [entity.name, entity.address, "hi@u-do-craft.store"], signatory: "Удовик М. Г." });
    const other = { ...entity, name: "ТОВ «Тест»", code: "12345678", iban: IBAN, bank: "Банк" };
    expect(invoiceSupplier({ ...DEFAULT_COMPANY, entities: [{ ...entity, forInvoices: false }, other] }).lines.slice(0, 2)).toEqual(["ТОВ «Тест»", "ЄДРПОУ 12345678"]);
  });
  it("routes to the pin", () => expect(directionsUrl({ lat: 1.5, lng: 2.5 })).toMatch(/destination=1\.5,2\.5$/));
});
