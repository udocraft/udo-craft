const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Contacts of a saved order, in the shape of the new order form. */
export function contactFromCustomer(data: object | null | undefined, networks: readonly string[]) {
  const d = (data ?? {}) as Record<string, unknown>;
  // Stored as "Instagram: @name"; typed by hand it can be only the name.
  const social = text(d.social_channel);
  const network = networks.find((n) => social.toLowerCase().startsWith(`${n.toLowerCase()}:`));
  return {
    name: text(d.name),
    email: text(d.email),
    phone: text(d.phone),
    company: text(d.company),
    edrpou: text(d.edrpou),
    ...(network ? { socialNetwork: network } : {}),
    socialHandle: network ? social.slice(network.length + 1).trim() : social,
    ...(d.delivery === "pickup" || d.delivery === "nova_poshta" ? { delivery: d.delivery } : {}),
    novaPoshtaDetails: text(d.delivery_details),
  };
}

const DELIVERY_LABELS: Record<string, string> = { nova_poshta: "Нова Пошта", pickup: "Самовивіз" };

export const deliveryLabel = (delivery: string | null | undefined) => (delivery ? DELIVERY_LABELS[delivery] ?? delivery : "");
