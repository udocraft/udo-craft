import { cache } from "react";
import { unstable_cache } from "next/cache";
import { COMPANY_SLUG, companyFromSaved, DEFAULT_COMPANY, publicCompany, type CompanyProfile } from "@udo/shared/company";
import { createServiceClient } from "@/lib/supabase/service";
import { siteContacts, TELEGRAM_BOT, type SiteContacts } from "@/lib/contacts";

export type { SiteContacts } from "@/lib/contacts";

const read = unstable_cache(
  async (): Promise<unknown> => {
    const { data, error } = await createServiceClient().from("cms_content").select("body").eq("slug", COMPANY_SLUG).maybeSingle();
    // Thrown, so that a failure is not kept for a minute.
    if (error) throw new Error(error.message);
    return data?.body ?? null;
  },
  ["company"],
  { revalidate: 60 },
);

/** Until details are saved in the admin, Telegram links lead to the configured bot. */
const unsaved = (): CompanyProfile => (TELEGRAM_BOT
  ? { ...DEFAULT_COMPANY, socials: DEFAULT_COMPANY.socials.map((s) => (s.network === "telegram" ? { ...s, url: `https://t.me/${TELEGRAM_BOT}` } : s)) }
  : DEFAULT_COMPANY);

/**
 * Cached for a minute, like the ISR pages that render the header. Never throws.
 * One read per page: the header, footer and legal block share it, also when it fails.
 */
export const getCompany = cache(async (): Promise<CompanyProfile> => {
  try {
    const body = await read();
    return publicCompany(body ? companyFromSaved(body) : unsaved());
  } catch (err) {
    console.error("company details: read failed:", err instanceof Error ? err.message : err);
    return publicCompany(unsaved());
  }
});

export async function getSiteContacts(locale: string): Promise<SiteContacts> {
  return siteContacts(await getCompany(), locale);
}
