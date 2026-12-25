/**
 * Company details entered once in the admin (Settings → Компанія) and used by the
 * storefront, the order forms and the invoices. Safe for the browser.
 * Stored in `cms_content` under COMPANY_SLUG; the table is public to read.
 */

export const COMPANY_SLUG = "company";

export const SOCIAL_NETWORKS = {
  instagram: "Instagram",
  telegram: "Telegram",
  tiktok: "TikTok",
  threads: "Threads",
  facebook: "Facebook",
  viber: "Viber",
  whatsapp: "WhatsApp",
  youtube: "YouTube",
  linkedin: "LinkedIn",
} as const;
export type SocialNetwork = keyof typeof SOCIAL_NETWORKS;

export interface CompanySocial { network: SocialNetwork; url: string }

export interface LegalEntity {
  name: string;
  /** ЄДРПОУ (8 digits) or РНОКПП (10 digits). */
  code: string;
  address: string;
  iban: string;
  bank: string;
  /** As printed next to the signature line. */
  signatory: string;
  showOnSite: boolean;
  /** Exactly one entity issues invoices. */
  forInvoices: boolean;
}

/** Days are 1 (Monday) to 7 (Sunday); times are "HH:MM". */
export interface OpeningHours { from: number; to: number; open: string; close: string }

export interface MapLocation { lat: number; lng: number }

export interface CompanyProfile {
  phones: string[];
  emails: string[];
  socials: CompanySocial[];
  entities: LegalEntity[];
  /** `latin` is shown in every language except Ukrainian. */
  address: { uk: string; latin: string; office: string };
  hours: OpeningHours[];
  location: MapLocation;
  /** Picture of the map with `location` in its centre; null uses the storefront's built-in one. */
  mapImage: string | null;
}

export const DEFAULT_COMPANY: CompanyProfile = {
  // The number used before had one digit too many. No number is better than one that cannot be called.
  phones: [],
  emails: ["hi@u-do-craft.store"],
  socials: [
    { network: "instagram", url: "https://www.instagram.com/u.do.craft/" },
    { network: "telegram", url: "https://t.me/udostore" },
    { network: "tiktok", url: "https://www.tiktok.com/@u.do.craft" },
    { network: "threads", url: "https://www.threads.net/@u.do.craft" },
  ],
  entities: [{
    name: "ФОП Удовик Марина Григорівна",
    code: "",
    address: "79000, м. Львів, вул. Джерельна, 69",
    iban: "",
    bank: "",
    signatory: "Удовик М. Г.",
    showOnSite: true,
    forInvoices: true,
  }],
  address: { uk: "м. Львів, вул. Джерельна, 69", latin: "Lviv, Dzherelna St. 69", office: "10" },
  hours: [{ from: 1, to: 4, open: "10:00", close: "18:00" }, { from: 5, to: 5, open: "10:00", close: "16:00" }],
  location: { lat: 49.852677, lng: 24.019249 },
  mapImage: null,
};

// ── Checks, shared by the admin form and the API ───────────────────────────

/** Spaces, and the invisible marks that come along when a number is copied from another app. */
const GAPS = /[\s\p{Cf}]/gu;

/** "063 000 00 00" and "380630000000" become "+380 63 000 00 00". Anything else is only trimmed. */
export function tidyPhone(value: string): string {
  const phone = value.replace(/\p{Cf}/gu, "").trim();
  if (!/^\+?[\d\s()-]+$/.test(phone)) return phone;
  const digits = phone.replace(/\D/g, "");
  const local = !phone.startsWith("+") && /^0\d{9}$/.test(digits) ? digits.slice(1) : /^380(\d{9})$/.exec(digits)?.[1];
  return local ? `+380 ${local.replace(/^(\d\d)(\d{3})(\d\d)(\d\d)$/, "$1 $2 $3 $4")}` : phone;
}

/** No gaps, capitals, and a Latin A in place of the Cyrillic one that looks the same. */
export const tidyIban = (value: string) => value.replace(GAPS, "").toUpperCase().replace(/\u0410/g, "A");

export const tidyEntityCode = (value: string) => value.replace(GAPS, "");

/** International format. Ukrainian numbers must have exactly nine digits after +380. */
export function isPhone(value: string): boolean {
  if (!/^\+[\d\s()-]+$/.test(value.trim())) return false;
  const digits = value.replace(/\D/g, "");
  return digits.startsWith("380") ? digits.length === 12 : digits.length >= 8 && digits.length <= 15;
}

/** Length and check digits, so a mistyped account never reaches an invoice. */
export function isIban(value: string): boolean {
  const iban = value.replace(/\s/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban) || (iban.startsWith("UA") && !/^UA\d{27}$/.test(iban))) return false;
  let rest = 0;
  for (const char of iban.slice(4) + iban.slice(0, 4)) {
    for (const digit of String(parseInt(char, 36))) rest = (rest * 10 + Number(digit)) % 97;
  }
  return rest === 1;
}

export const isEntityCode = (value: string) => /^(\d{8}|\d{10})$/.test(value);

// ── Reading ────────────────────────────────────────────────────────────────

/** Saved details over the defaults. A list saved empty stays empty. */
export function companyFromSaved(body: unknown): CompanyProfile {
  const b = (body && typeof body === "object" ? body : {}) as Partial<CompanyProfile>;
  const list = <T,>(value: T[] | undefined, fallback: T[]) => (Array.isArray(value) ? value : fallback);
  return {
    phones: list(b.phones, DEFAULT_COMPANY.phones),
    emails: list(b.emails, DEFAULT_COMPANY.emails),
    socials: list(b.socials, DEFAULT_COMPANY.socials).filter((s) => s.network in SOCIAL_NETWORKS),
    entities: list(b.entities, DEFAULT_COMPANY.entities),
    address: { ...DEFAULT_COMPANY.address, ...b.address },
    hours: list(b.hours, DEFAULT_COMPANY.hours),
    location: b.location ?? DEFAULT_COMPANY.location,
    mapImage: b.mapImage ?? null,
  };
}

/**
 * What the public may see: entities marked for the site and the one that issues invoices.
 * Bank details stay only on the latter, because customers get them on the invoice.
 */
export function publicCompany(company: CompanyProfile): CompanyProfile {
  return {
    ...company,
    entities: company.entities
      .filter((e) => e.showOnSite || e.forInvoices)
      .map((e) => (e.forInvoices ? e : { ...e, iban: "", bank: "" })),
  };
}

// ── Showing ────────────────────────────────────────────────────────────────

/** Digits and a leading "+" only, for tel: links. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^+\d]/g, "")}`;

export const directionsUrl = ({ lat, lng }: MapLocation) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

export const companyAddress = (company: Pick<CompanyProfile, "address">, locale: string) =>
  (locale === "uk" ? company.address.uk : company.address.latin) || company.address.uk;

const codeLabel = (code: string) => (code.length === 8 ? "ЄДРПОУ" : "РНОКПП");

/** "Mon–Thu 10:00–18:00, Fri 10:00–16:00" in the given language. Ranges do not break across lines. */
export function formatHours(hours: OpeningHours[], locale: string): string {
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  // 5 January 2026 is a Monday.
  const day = (n: number) => weekday.format(new Date(Date.UTC(2026, 0, 4 + n))).replace(/\.$/, "");
  const range = (a: string, b: string) => `${a}\u2060–\u2060${b}`;
  return hours
    .map((h) => `${h.from === h.to ? day(h.from) : range(day(h.from), day(h.to))}\u00a0${range(h.open, h.close)}`)
    .join(", ");
}

/** The supplier block of an invoice: name first, then every detail that is filled in. */
export function invoiceSupplier(company: CompanyProfile): { lines: string[]; signatory: string } {
  const entity = company.entities.find((e) => e.forInvoices) ?? company.entities[0];
  if (!entity) throw new Error("No legal entity for invoices");
  return {
    lines: [
      entity.name,
      entity.code && `${codeLabel(entity.code)} ${entity.code}`,
      entity.address,
      entity.iban && `IBAN ${entity.iban}`,
      entity.bank,
      company.phones[0],
      company.emails[0],
    ].filter(Boolean),
    signatory: entity.signatory,
  };
}

/** For the browser. Fails loudly: an invoice must not go out with outdated bank details. */
export async function fetchCompany(): Promise<CompanyProfile> {
  const res = await fetch("/api/company");
  if (!res.ok) throw new Error(`Company details: ${res.status}`);
  return res.json();
}
