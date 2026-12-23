import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jsonPost, signedInUser } from "../../_test/helpers";

const state = vi.hoisted(() => ({ owned: true, stored: [] as Record<string, unknown>[], saved: [] as Record<string, unknown>[] }));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    const query = { select: () => query, eq: () => query, ilike: () => query, maybeSingle: async () => ({ data: state.owned ? { id: leadId } : null }) };
    return { auth: { getUser: async () => ({ data: { user: signedInUser }, error: null }) }, from: () => query };
  },
}));
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({ rpc: async (fn: string) => ({ data: fn === "integrations_load" ? state.saved : true, error: null }), from: () => ({ insert: async (row: Record<string, unknown>) => { state.stored.push(row); return { error: null }; } }) }),
}));

const leadId = "7d7f2b0e-95e7-4a3c-8c6f-0c1a3f1a9d11";
const post = async (body: unknown) => {
  const { POST } = await import("./route");
  return POST(jsonPost("/api/cabinet/telegram-link", body));
};

describe("POST /api/cabinet/telegram-link", () => {
  beforeEach(() => {
    vi.resetModules();
    state.owned = true;
    state.stored = [];
    state.saved = [];
    vi.stubEnv("NEXT_PUBLIC_TELEGRAM_BOT_USERNAME", "@udo_test_bot");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("400 when lead_id is not a uuid", async () => {
    expect((await post({ lead_id: "1" })).status).toBe(400);
  });

  it("404 for an order of another customer, and stores nothing", async () => {
    state.owned = false;
    expect((await post({ lead_id: leadId })).status).toBe(404);
    expect(state.stored).toHaveLength(0);
  });

  it("503 when the bot is not configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_TELEGRAM_BOT_USERNAME", "");
    expect((await post({ lead_id: leadId })).status).toBe(503);
  });

  it("uses the bot saved in the admin, and none when it is switched off there", async () => {
    state.saved = [{ provider: "telegram_client", enabled: true, config: { username: "saved_bot" }, secrets: { bot_token: "t" } }];
    expect((await (await post({ lead_id: leadId })).json()).url).toContain("https://t.me/saved_bot?start=");
    vi.resetModules();
    state.saved[0].enabled = false;
    expect((await post({ lead_id: leadId })).status).toBe(503);
  });

  it("returns a link and stores only the hash of its token", async () => {
    const { url } = await (await post({ lead_id: leadId })).json();
    const token = url.match(/^https:\/\/t\.me\/udo_test_bot\?start=([\w-]{32})$/)?.[1];
    expect(token).toBeTruthy();
    expect(state.stored[0]).toMatchObject({ purpose: "order", lead_id: leadId });
    expect(JSON.stringify(state.stored)).not.toContain(token);
  });
});
