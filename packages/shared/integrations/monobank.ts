import { ProviderError, requestJson, textDetails, type BasketLine, type PaymentPageInput, type PaymentSnapshot } from "./provider";

// https://monobank.ua/api-docs/acquiring
const API = "https://api.monobank.ua/api/merchant";
const NAME = "monobank";
const UAH = 980;

type Json = Record<string, unknown>;

async function call(token: string, path: string, body?: object): Promise<Json> {
  const { status, body: json } = await requestJson(NAME, `${API}${path}`, {
    method: body ? "POST" : "GET",
    headers: { "X-Token": token, "X-Cms": "U:DO", ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = (json ?? {}) as Json;
  if (status === 403) throw new ProviderError("monobank: токен недійсний");
  if (status !== 200) throw new ProviderError(`monobank: ${data.errText ?? data.errorDescription ?? `HTTP ${status}`}`);
  return data;
}

export async function testMonobank(token: string): Promise<string> {
  const merchant = await call(token, "/details");
  return `Підключено${merchant.merchantName ? `: ${merchant.merchantName}` : ""}`;
}

const receiptLines = (basket: BasketLine[]) => basket.map((line) => ({ ...line, total: line.sum * line.qty, unit: "шт." }));

export async function createMonobankPage(token: string, input: PaymentPageInput): Promise<{ externalId: string; pageUrl: string }> {
  const invoice = await call(token, "/invoice/create", {
    amount: input.amountCents,
    ccy: UAH,
    merchantPaymInfo: {
      reference: input.attemptId,
      destination: input.description,
      comment: input.description,
      basketOrder: receiptLines(input.basket),
    },
    redirectUrl: input.returnUrl,
    webHookUrl: input.webhookUrl,
    validity: input.lifetimeSeconds,
    paymentType: "debit",
  });
  if (typeof invoice.invoiceId !== "string" || typeof invoice.pageUrl !== "string") throw new ProviderError("monobank не повернув посилання");
  return { externalId: invoice.invoiceId, pageUrl: invoice.pageUrl };
}

const STATUS: Record<string, PaymentSnapshot["status"]> = {
  created: "created", processing: "processing", hold: "processing", success: "paid", reversed: "paid",
  failure: "failed", expired: "expired",
};

export function monobankSnapshot(invoice: Json, expected: { attemptId: string; amountCents: number }): PaymentSnapshot {
  const status = STATUS[String(invoice.status)];
  if (!status) throw new ProviderError(`monobank: невідомий статус ${invoice.status}`);
  if (invoice.reference !== expected.attemptId) throw new ProviderError("monobank: рахунок належить іншому платежу");
  const amount = Number(invoice.amount);
  if (status === "paid" && (amount !== expected.amountCents || Number(invoice.ccy) !== UAH)) {
    throw new ProviderError("monobank: сума або валюта не збігається з рахунком");
  }
  const kept = invoice.status === "reversed" ? 0 : Number(invoice.finalAmount ?? amount);
  const info = (invoice.paymentInfo ?? {}) as Json;
  return {
    status,
    paidCents: status === "paid" ? amount : 0,
    refundedCents: status === "paid" ? Math.max(0, amount - kept) : 0,
    updatedAt: typeof invoice.modifiedDate === "string" ? invoice.modifiedDate : null,
    details: textDetails({ card: info.maskedPan, bank: info.bank, method: info.paymentMethod, rrn: info.rrn, error: invoice.failureReason }),
  };
}

export async function monobankStatus(token: string, externalId: string, expected: { attemptId: string; amountCents: number }) {
  return monobankSnapshot(await call(token, `/invoice/status?invoiceId=${encodeURIComponent(externalId)}`), expected);
}

/** Makes an unpaid invoice impossible to pay. */
export async function closeMonobankPage(token: string, externalId: string): Promise<void> {
  await call(token, "/invoice/remove", { invoiceId: externalId });
}

export async function refundMonobank(token: string, externalId: string, attemptId: string, basket: BasketLine[]): Promise<void> {
  const res = await call(token, "/invoice/cancel", { invoiceId: externalId, extRef: `refund-${attemptId}`, items: receiptLines(basket) });
  if (res.status === "failure") throw new ProviderError("monobank відхилив повернення");
}
