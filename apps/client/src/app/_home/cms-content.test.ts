import { beforeEach, describe, expect, it, vi } from "vitest";

// Answers like the real database: an unknown table or column is an error, filters really filter.
type Row = Record<string, unknown>;
let rows: Row[] = [];

vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    from: (table: string) => {
      let data = table === "cms_content" ? [...rows] : [];
      let error = table === "cms_published" ? { message: "Could not find the table 'public.cms_published'" } : null;
      const answer = () => (error ? { data: null, error } : { data, error: null });
      const filter = (column: string, keep: (v: unknown) => boolean) => {
        if (table === "cms_content") {
          if (!["slug", "published"].includes(column)) error = { message: `column ${column} does not exist` };
          data = data.filter((r) => keep(r[column]));
        }
        return query;
      };
      const one = () => Promise.resolve(error ? answer() : { data: data[0] ?? null, error: null });
      const query = {
        select: () => query,
        order: () => query,
        eq: (c: string, v: unknown) => filter(c, (x) => x === v),
        in: (c: string, v: unknown[]) => filter(c, (x) => v.includes(x)),
        single: one,
        maybeSingle: one,
        then: (ok: (v: unknown) => unknown) => Promise.resolve(answer()).then(ok),
      };
      return query;
    },
  }),
}));
// Only the React that Next.js runs on the server has cache().
vi.mock("react", async (original) => ({ ...(await original<typeof import("react")>()), cache: (fn: unknown) => fn }));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key, setRequestLocale: () => {} }));
vi.mock("@/app/_components/ContentPageShell", () => ({ ContentPageShell: () => null }));
vi.mock("@/lib/seo", () => ({ pageMetadata: () => ({}) }));

import { getCompany, getSiteContacts } from "@/lib/site-contacts";
import PrivacyPage from "../[locale]/privacy/page";
import TermsPage from "../[locale]/terms/page";
import { cmsFaq, cmsGuarantees } from "./context";
import { loadHomeData } from "./data";

const params = Promise.resolve({ locale: "uk" });

beforeEach(() => {
  rows = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe.each([
  ["page_privacy", PrivacyPage],
  ["page_terms", TermsPage],
])("%s", (slug, Page) => {
  const body = { title: "Draft title", html: "<p>text</p>" };

  it("keeps a draft private", async () => {
    rows = [{ slug, body, published: false }];
    expect((await Page({ params })).props).toMatchObject({ title: "title", html: null });
  });

  it("shows a published text", async () => {
    rows = [{ slug, body, published: true }];
    expect((await Page({ params })).props).toMatchObject({ title: "Draft title", html: "<p>text</p>" });
  });
});

describe("home page sections", () => {
  it("reads what the admin saved, and no text pages", async () => {
    // The section editor never sends `published`, so it stays false.
    rows = [
      { slug: "home_contact", body: { phone: "+380 1" }, published: false },
      { slug: "page_privacy", body: { html: "draft" }, published: false },
    ];
    expect((await loadHomeData("uk")).cms).toEqual({ home_contact: { phone: "+380 1" } });
  });

  it("falls back to the default contacts", async () => {
    const contacts = await getSiteContacts("en");
    expect(contacts).toMatchObject({ phones: [], emails: ["hi@u-do-craft.store"], address: "Lviv, Dzherelna St. 69", mapImage: "/map-lviv.webp" });
  });

  it("shows the company details saved in the admin, and only what is public", async () => {
    const entity = { code: "", address: "", iban: "UA1", bank: "Bank", signatory: "", showOnSite: false, forInvoices: false };
    rows = [{ slug: "company", body: { phones: ["+380 63 000 00 00"], emails: [], entities: [
      { ...entity, name: "hidden" },
      { ...entity, name: "shown", showOnSite: true },
      { ...entity, name: "invoices", forInvoices: true },
    ] }, published: false }];
    expect(await getSiteContacts("uk")).toMatchObject({ phones: ["+380 63 000 00 00"], emails: [], address: "м. Львів, вул. Джерельна, 69" });
    expect((await getCompany()).entities.map((e) => [e.name, e.iban])).toEqual([["shown", ""], ["invoices", "UA1"]]);
  });
});

describe("lists written in Ukrainian", () => {
  const cms = {
    home_faq: { items: [{ question: "Питання", answer: "Відповідь" }, { question: "Без відповіді", answer: " " }] },
    home_trust: { guarantees: [{ title: "Якість", body: "Опис" }, {}] },
  };

  it("show finished rows on uk only", () => {
    expect(cmsFaq({ locale: "uk", cms })).toEqual([{ question: "Питання", answer: "Відповідь" }]);
    expect(cmsGuarantees({ locale: "uk", cms })).toEqual([{ title: "Якість", body: "Опис" }]);
    expect(cmsFaq({ locale: "en", cms })).toBeNull();
    expect(cmsGuarantees({ locale: "en", cms })).toBeNull();
  });

  it("give way to the translations when empty", () => {
    const empty = { home_faq: { items: [] }, home_trust: { guarantees: [{}] } };
    expect(cmsFaq({ locale: "uk", cms: empty })).toBeNull();
    expect(cmsGuarantees({ locale: "uk", cms: empty })).toBeNull();
  });
});
