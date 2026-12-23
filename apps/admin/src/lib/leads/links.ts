/** Addresses of the pages around an order. Every link between them is built here. */

interface LeadRef {
  id: string;
  customer_data?: { email?: string; phone?: string; keycrm_client_id?: number | string } | null;
}

/** Clients are not stored: a client is all orders with one KeyCRM client id, else one email, else one phone. */
export function clientKey(lead: LeadRef): string {
  const keycrm = lead.customer_data?.keycrm_client_id;
  if (keycrm) return `keycrm:${keycrm}`;
  const email = lead.customer_data?.email?.trim();
  if (email) return email;
  // The last nine digits are the same with and without the country code.
  const digits = lead.customer_data?.phone?.replace(/\D/g, "") ?? "";
  return digits.length >= 9 ? `phone:${digits.slice(-9)}` : `__noemail__${lead.id}`;
}

export const clientHref = (key: string) => `/clients/${encodeURIComponent(key)}`;
export const orderHref = (id: string) => `/orders/${id}`;
export const chatHref = (id: string) => `/messages?leadId=${id}`;
export const productHref = (id: string) => `/products/${id}`;
/** A new order with the contacts of this order already filled in. */
export const newOrderHref = (fromId: string) => `/orders/new?leadId=${fromId}`;
/** A new production document with the lines of this order already filled in. */
export const newProductionHref = (id: string) => `/erp/production/new?leadId=${id}`;

/** By key, or by email: a KeyCRM client has another key, but links from a user only know the email. */
export function findClient<T extends { key: string; email: string }>(clients: T[], key: string): T | undefined {
  const wanted = key.trim().toLowerCase();
  return clients.find((c) => c.key === key) ?? clients.find((c) => c.email && c.email.toLowerCase() === wanted);
}
