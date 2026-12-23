import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { jsonPost } from "../_test/helpers";

const id = "7d7f2b0e-95e7-4a3c-8c6f-0c1a3f1a9d11";
const core = vi.hoisted(() => ({ startPayment: vi.fn(), syncPayment: vi.fn(), syncByAttemptId: vi.fn(), getPayment: vi.fn() }));
const notifyTeam = vi.hoisted(() => vi.fn());

vi.mock("@udo/shared/integrations", () => ({ ...core, PaymentError: class extends Error { constructor(public status: number, m: string) { super(m); } } }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({}) }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true }) }));
vi.mock("@/lib/inbox-dispatch", () => ({ notifyTeam }));

beforeEach(() => { vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://shop.test"); vi.clearAllMocks(); });
afterEach(() => vi.unstubAllEnvs());

describe("payment routes", () => {
  it("start: sends the customer to the bank and brings them back in their language", async () => {
    core.startPayment.mockResolvedValue({ url: "https://bank.test/p" });
    const { POST } = await import("./[id]/start/route");
    const res = await POST(jsonPost(`/api/payments/${id}/start`, { locale: "uk" }), { params: { id } });
    expect(await res.json()).toEqual({ url: "https://bank.test/p" });
    expect(core.startPayment.mock.calls[0][2]).toEqual({
      returnUrl: `https://shop.test/api/payments/${id}/return?locale=uk`,
      webhookUrl: "https://shop.test/api/payments/webhook",
    });
  });

  it("return: ignores what the request claims and accepts Portmone's form POST", async () => {
    core.syncPayment.mockResolvedValue({ status: "pending", messageId: null });
    const { POST } = await import("./[id]/return/route");
    const request = new NextRequest(`https://shop.test/api/payments/${id}/return?locale=uk`, {
      method: "POST", body: new URLSearchParams({ RESULT: "0", BILL_AMOUNT: "1" }),
    });
    const res = await POST(request, { params: { id } });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`https://shop.test/uk/pay/${id}?returned=1`);
    expect(core.syncPayment).toHaveBeenCalledWith({}, id);
  });

  it("return: an unknown language cannot change where the customer goes", async () => {
    core.syncPayment.mockResolvedValue(null);
    const { GET } = await import("./[id]/return/route");
    const res = await GET(new NextRequest(`https://shop.test/api/payments/${id}/return?locale=//evil.test`), { params: { id } });
    expect(res.headers.get("location")).toBe(`https://shop.test/pay/${id}?returned=1`);
  });

  it.each([["monobank", { reference: id, status: "success" }], ["Portmone", { shopOrderNumber: id, status: "PAYED" }]])(
    "webhook: %s only triggers our own check, and the team hears about new money", async (_name, body) => {
      core.syncByAttemptId.mockResolvedValue({ status: "paid", messageId: "m1" });
      const { POST } = await import("./webhook/route");
      expect(await (await POST(jsonPost("/api/payments/webhook", body))).json()).toEqual({ errorCode: "0", reason: "OK" });
      expect(core.syncByAttemptId).toHaveBeenCalledWith({}, id);
      expect(notifyTeam).toHaveBeenCalledWith("m1");
    });

  it("webhook: asks the bank to repeat when the check failed", async () => {
    core.syncByAttemptId.mockRejectedValue(new Error("down"));
    const { POST } = await import("./webhook/route");
    expect((await POST(jsonPost("/api/payments/webhook", { reference: id }))).status).toBe(500);
  });

  it("status: never uses a stored copy of the database's answer", async () => {
    expect((await import("./[id]/route")).fetchCache).toBe("force-no-store");
  });
});
