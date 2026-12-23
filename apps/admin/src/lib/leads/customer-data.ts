type CustomerData = Record<string, unknown>;

const filled = (value: unknown) => typeof value === "string" && value.trim().length > 0;

/** An order needs one way to reach the customer, the same rule as when staff create it. */
export function hasContact(data: object): boolean {
  const d = data as CustomerData;
  return [d.phone, d.email, d.social_channel, d.tg_username].some(filled);
}

/**
 * Orders made in the admin before 2026-12-23 kept the delivery address and files under other
 * names, so no page showed them. Read them under the names every page uses.
 */
export function withCurrentFieldNames<T extends { customer_data?: unknown }>(lead: T): T {
  const data = lead.customer_data as CustomerData | null | undefined;
  if (!data || (data.nova_poshta_details === undefined && data.extra_files === undefined)) return lead;
  const { nova_poshta_details, extra_files, ...rest } = data;
  return {
    ...lead,
    customer_data: {
      ...rest,
      delivery_details: rest.delivery_details ?? nova_poshta_details,
      attachments: rest.attachments ?? extra_files,
    },
  };
}
