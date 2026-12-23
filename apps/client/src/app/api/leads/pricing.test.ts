import { beforeEach, describe, expect, it, vi } from "vitest";
import { jsonPost } from "../_test/helpers";

const inserted: Record<string, unknown[]> = {};

/** Just enough of the database: a price list to read, and a record of what is written. */
const rows: Record<string, unknown[]> = {
  products: [{ id: "tee", base_price_cents: 40000, discount_grid: [] }],
  print_type_pricing: [{ print_type: "dtf", size_label: "A4", qty_tiers: [{ min_qty: 1, price_cents: 15000 }, { min_qty: 50, price_cents: 9000 }] }],
};
const service = {
  from: (table: string) => ({
    select: () => Object.assign(Promise.resolve({ data: rows[table], error: null }), { in: async () => ({ data: rows[table], error: null }) }),
    insert: (value: unknown) => {
      (inserted[table] ??= []).push(value);
      return { error: null, select: () => ({ single: async () => ({ data: value, error: null }) }) };
    },
  }),
};

vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true }) }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => service }));
vi.mock("@/lib/supabase/env", () => ({ getSupabaseServiceEnv: () => ({ serviceRoleKey: "service" }) }));
vi.mock("@/lib/email", () => ({ sendOrderConfirmation: async () => undefined, sendContactNotification: async () => undefined }));

import { POST } from "./route";

const item = (size: string, quantity: number, group?: string) => ({
  product_id: "tee", size, color: "Black", quantity,
  technical_metadata: { layers: [{ type: "dtf", sizeLabel: "A4", side: "front", url: "https://x/logo.png" }], ...(group ? { design_group_id: group } : {}) },
});
const order = (order_items: unknown[]) =>
  POST(jsonPost("/api/leads", { customer_data: { name: "Ira", email: "ira@example.com", phone: "+380501112233" }, order_items }));

describe("POST /api/leads pricing", () => {
  beforeEach(() => { for (const key of Object.keys(inserted)) delete inserted[key]; });

  it("gives a design split over sizes the discount of its total", async () => {
    expect((await order([item("S", 20, "g"), item("M", 30, "g")])).status).toBe(201);
    expect(inserted.leads[0]).toMatchObject({ total_amount_cents: 50 * (35200 + 9000) });
    expect(inserted.order_items[0]).toMatchObject([
      { size: "S", quantity: 20, unit_price_cents: 35200, print_cost_cents: 9000 },
      { size: "M", quantity: 30, unit_price_cents: 35200, print_cost_cents: 9000 },
    ]);
  });

  it("prices separate designs on their own", async () => {
    await order([item("S", 20), item("M", 30)]);
    expect(inserted.leads[0]).toMatchObject({ total_amount_cents: 50 * (38000 + 15000) });
  });
});
