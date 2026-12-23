/** Contact details saved on the account page (Supabase user metadata). */
export interface Profile {
  name: string;
  company: string;
  phone: string;
  edrpou: string;
  social: string;
}

type Source = Record<string, unknown> | null | undefined;

/**
 * Saved details win over those of the last order, field by field. A field the customer
 * cleared on purpose is stored as "" and stays empty.
 */
export function profileFrom(metadata: Source, lastOrder?: Source): Profile {
  const pick = (saved: string, ordered: string) => {
    const value = typeof metadata?.[saved] === "string" ? metadata[saved] : lastOrder?.[ordered];
    return typeof value === "string" ? value : "";
  };
  return {
    name: pick("contact_name", "name"),
    company: pick("company_name", "company"),
    phone: pick("phone", "phone"),
    edrpou: pick("edrpou", "edrpou"),
    social: pick("social_channel", "social_channel"),
  };
}

const NETWORKS = ["telegram", "instagram", "viber", "whatsapp", "facebook"];

interface Contact { name: string; email: string; phone: string; company: string; edrpou: string; socialNetwork: string; socialHandle: string }

/** Fills the empty checkout fields. Nothing the customer typed is replaced. */
export function fillContact<T extends Contact>(contact: T, profile: Profile, email: string): T {
  const [head, ...rest] = profile.social.split(":");
  const network = rest.length && NETWORKS.includes(head.trim().toLowerCase()) ? head.trim().toLowerCase() : null;
  return {
    ...contact,
    name: contact.name || profile.name,
    email: contact.email || email,
    phone: contact.phone || profile.phone,
    company: contact.company || profile.company,
    edrpou: contact.edrpou || profile.edrpou,
    ...(!contact.socialHandle && profile.social
      ? { socialNetwork: network ?? contact.socialNetwork, socialHandle: network ? rest.join(":").trim() : profile.social }
      : {}),
  };
}
