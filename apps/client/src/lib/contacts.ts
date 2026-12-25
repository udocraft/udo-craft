// Browser-safe: types and helpers only. The database read lives in site-contacts.ts (server).
import {
  companyAddress, directionsUrl, formatHours, SOCIAL_NETWORKS, type CompanyProfile, type CompanySocial, type SocialNetwork,
} from "@udo/shared/company";

/** Company details (admin, Settings → Компанія) as the header, footer and contact section show them. */
export interface SiteContacts {
  /** The first phone and email are the main ones. Either list may be empty. */
  phones: string[];
  emails: string[];
  socials: CompanySocial[];
  address: string;
  /** "Mon–Thu 10:00–18:00", or "" when no hours are set. */
  hours: string;
  directionsUrl: string;
  mapImage: string;
}

/** Client bot, without "@". Empty until the bot is set up. */
export const TELEGRAM_BOT = (process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? "").trim().replace(/^@/, "");

/** The default place, drawn with the same style as the pictures the admin saves. */
const DEFAULT_MAP_IMAGE = "/map-lviv.webp";

export function siteContacts(company: CompanyProfile, locale: string): SiteContacts {
  return {
    phones: company.phones,
    emails: company.emails,
    socials: company.socials,
    address: companyAddress(company, locale),
    hours: formatHours(company.hours, locale),
    directionsUrl: directionsUrl(company.location),
    mapImage: company.mapImage ?? DEFAULT_MAP_IMAGE,
  };
}

export const socialUrl = (contacts: Pick<SiteContacts, "socials">, network: SocialNetwork): string | undefined =>
  contacts.socials.find((s) => s.network === network)?.url;

export const socialName = (network: SocialNetwork) => SOCIAL_NETWORKS[network];
