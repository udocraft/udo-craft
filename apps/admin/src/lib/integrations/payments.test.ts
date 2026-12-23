import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { amountFor, basketFor } from "@udo/shared/integrations/payments";
import { monobankSnapshot, createMonobankPage } from "@udo/shared/integrations/monobank";
import { createPortmonePage, portmoneSignature, portmoneSnapshot, portmoneStatus } from "@udo/shared/integrations/portmone";
import { clearIntegrationCache, getIntegration, liveIntegration, type Db } from "@udo/shared/integrations/store";

const attemptId = "33333333-3333-4333-8333-333333333333";
const page = { attemptId, amountCents: 125050, description: "d", basket: [], returnUrl: "https://s.test/r", webhookUrl: "https://s.test/w", lifetimeSeconds: 3600 };
const keys = { payeeId: "1185", login: "WDISHOP", password: "p", signKey: "BDFC166F8AE2F5323A557DB6CA16758D" };

const answer = (body: unknown, status = 200) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));
const sent = () => JSON.parse((vi.mocked(fetch).mock.calls[0][1] as RequestInit).body as string);
beforeEach(() => { vi.useFakeTimers({ now: new Date("2026-12-23T21:30:00Z") }); clearIntegrationCache(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("amounts", () => {
  it("full, deposit, balance and custom", () => {
    expect(amountFor("full", 100001, 0)).toBe(100001);
    expect(amountFor("deposit", 100001, 0)).toBe(50001);
    expect(amountFor("balance", 100001, 50001)).toBe(50000);
    expect(amountFor("custom", 100001, 0, 1500)).toBe(1500);
  });
  it.each([["full", 0, 0], ["balance", 100, 100], ["deposit", 1000, 800], ["custom", 1000, 0, 50], ["custom", 1000, 0, 2000]] as const)(
    "refuses %s of %i with %i paid", (purpose, total, paid, custom?: number) => {
      expect(() => amountFor(purpose, total, paid, custom)).toThrow();
    });
});

describe("receipt lines", () => {
  const item = { quantity: 2, unit_price_cents: 400, print_cost_cents: 100, size: "M", color: "Black", products: { name: "T-shirt" } };
  it("lists the products when they add up to the amount", () => {
    expect(basketFor({ purpose: "full", amount_cents: 1000, order_number: "AB" }, [item])).toEqual([{ name: "T-shirt, Black, M", qty: 2, sum: 500, code: "AB-1" }]);
  });
  it("uses one line with the exact amount otherwise", () => {
    expect(basketFor({ purpose: "deposit", amount_cents: 700, order_number: "AB" }, [item])).toEqual([{ name: "Передплата за замовлення № AB", qty: 1, sum: 700, code: "AB" }]);
  });
});

describe("monobank", () => {
  const invoice = { invoiceId: "i", status: "success", amount: 125050, ccy: 980, finalAmount: 125050, reference: attemptId, modifiedDate: "2026-12-23T21:00:00Z", paymentInfo: { maskedPan: "4444****1111" } };
  const expected = { attemptId, amountCents: 125050 };
  it("reads a payment, a partial refund and a full refund", () => {
    expect(monobankSnapshot(invoice, expected)).toMatchObject({ status: "paid", paidCents: 125050, refundedCents: 0, details: { card: "4444****1111" } });
    expect(monobankSnapshot({ ...invoice, finalAmount: 25050 }, expected)).toMatchObject({ status: "paid", refundedCents: 100000 });
    expect(monobankSnapshot({ ...invoice, status: "reversed", finalAmount: 0 }, expected)).toMatchObject({ status: "paid", refundedCents: 125050 });
  });
  it.each([["amount", { amount: 1 }], ["currency", { ccy: 840 }], ["reference", { reference: "other" }], ["status", { status: "new-status" }]])(
    "refuses a wrong %s", (_n, change) => expect(() => monobankSnapshot({ ...invoice, ...change }, expected)).toThrow());
  it("sends the amount in kopecks and hides the token from errors", async () => {
    answer({ invoiceId: "i", pageUrl: "https://pay.test/i" });
    expect(await createMonobankPage("secret", page)).toEqual({ externalId: "i", pageUrl: "https://pay.test/i" });
    expect(sent()).toMatchObject({ amount: 125050, ccy: 980, merchantPaymInfo: { reference: attemptId }, redirectUrl: page.returnUrl });
    answer({ errCode: "FORBIDDEN" }, 403);
    await expect(createMonobankPage("secret", page)).rejects.toThrow(/^(?!.*secret).*недійсний/);
  });
});

describe("Portmone", () => {
  it("signs as in section 3.5 of the documentation", () => {
    const text = "118520261223233000" + Buffer.from("test").toString("hex").toUpperCase() + "1" + Buffer.from("WDISHOP").toString("hex").toUpperCase();
    expect(portmoneSignature(keys, "20261223233000", "test", "1")).toBe(createHmac("sha256", keys.signKey).update(text).digest("hex").toUpperCase());
  });
  it("sends hryvnias and Kyiv time", async () => {
    answer({ linkPayment: "https://prt.mn/x", errorCode: "0" });
    expect(await createPortmonePage(keys, page)).toEqual({ externalId: null, pageUrl: "https://prt.mn/x" });
    expect(sent()).toMatchObject({ payee: { dt: "20261223233000" }, order: { billAmount: "1250.50", billCurrency: "UAH", shopOrderNumber: attemptId } });
  });
  it("finds the payment among failed tries and adds up refunds", () => {
    const rows = [
      { status: "REJECTED", billAmount: "1250.5", shopBillId: "1", errorMessage: "No money" },
      { status: "PAYED", billAmount: "1250.5", shopBillId: "2", cardMask: "444433******1111" },
      { status: "RETURN", billAmount: "-1000", shopBillId: "3" }, { status: "RETURN", billAmount: "-.5", shopBillId: "4" },
    ];
    expect(portmoneSnapshot(rows, 125050)).toMatchObject({ status: "paid", paidCents: 125050, refundedCents: 100050, billId: "2" });
    expect(portmoneSnapshot(rows.slice(0, 1), 125050)).toMatchObject({ status: "created", paidCents: 0, details: { error: "No money" } });
    expect(() => portmoneSnapshot(rows, 100)).toThrow();
  });
  it("treats an error answered with HTTP 200 as an error, and ignores other orders", async () => {
    const attempt = { id: attemptId, amountCents: 125050, createdAt: new Date() };
    answer({ error: "Wrong signature", errorCode: "14" });
    await expect(portmoneStatus(keys, attempt)).rejects.toThrow("Wrong signature");
    answer([{ shopOrderNumber: "other", status: "PAYED", billAmount: "1250.5" }]);
    expect((await portmoneStatus(keys, attempt)).status).toBe("created");
  });
});

describe("stored keys", () => {
  const db = (result: object) => ({ from: () => null, rpc: vi.fn(async () => result) }) as unknown as Db;
  const row = { provider: "keycrm", enabled: false, secrets: { api_key: "db" }, config: {} };
  it("prefers saved keys, and a switched off integration does not fall back to variables", async () => {
    vi.stubEnv("KEYCRM_API_KEY", "env");
    const d = db({ data: [row], error: null });
    expect((await getIntegration(d, "keycrm"))?.secrets.api_key).toBe("db");
    expect(await liveIntegration(d, "keycrm")).toBeNull();
    expect(d.rpc).toHaveBeenCalledTimes(1);
  });
  it("uses variables until the migration is applied, but not when the database fails", async () => {
    vi.stubEnv("KEYCRM_API_KEY", "env");
    expect((await liveIntegration(db({ data: null, error: { code: "PGRST202", message: "" } }), "keycrm"))?.source).toBe("env");
    clearIntegrationCache();
    await expect(liveIntegration(db({ data: null, error: { code: "500", message: "down" } }), "keycrm")).rejects.toThrow("down");
  });
});

describe("daily payment check", () => {
  it("never uses a stored copy of the database's answer, such as a replaced bank key", () => {
    const source = readFileSync("src/app/api/payments/reconcile/route.ts", "utf8");
    expect(source).toContain('export const fetchCache = "force-no-store"');
  });
});
