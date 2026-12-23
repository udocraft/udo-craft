import { createHmac, randomUUID } from "node:crypto";
import { ProviderError, requestJson, textDetails, type PaymentPageInput, type PaymentSnapshot } from "./provider";

// https://docs.portmone.com.ua/docs/en/PaymentGatewayEng/
const GATEWAY = "https://www.portmone.com.ua/gateway/";
const NAME = "Portmone";
const DAY_MS = 24 * 60 * 60_000;
/** The longest period one status request may cover. */
const MAX_PERIOD_DAYS = 30;

export interface PortmoneKeys {
  payeeId: string;
  login: string;
  password: string;
  signKey: string;
}

type Row = Record<string, unknown>;

const amountText = (cents: number) => (cents / 100).toFixed(2);
/** "-.5" and "40" are both valid Portmone amounts. */
const toCents = (value: unknown) => Math.round(Number(value) * 100);

/** Date parts in Kyiv time, whatever zone the server runs in. */
function kyiv(date: Date): Record<string, string> {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Kyiv", hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(date);
  return Object.fromEntries(parts.map((p) => [p.type, p.value]));
}
const requestTime = (date: Date) => { const p = kyiv(date); return `${p.year}${p.month}${p.day}${p.hour}${p.minute}${p.second}`; };
const dayText = (date: Date) => { const p = kyiv(date); return `${p.day}.${p.month}.${p.year}`; };

const hex = (text: string) => Buffer.from(text, "utf8").toString("hex");

/** Section 3.5 of the Portmone documentation. */
export function portmoneSignature(keys: Pick<PortmoneKeys, "payeeId" | "login" | "signKey">, dt: string, orderNumber: string, amount: string): string {
  const text = `${keys.payeeId}${dt}${hex(orderNumber)}${amount}`.toUpperCase() + hex(keys.login).toUpperCase();
  return createHmac("sha256", keys.signKey).update(text).digest("hex").toUpperCase();
}

async function post(body: object): Promise<unknown> {
  const { body: json } = await requestJson(NAME, GATEWAY, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  return json;
}

function failure(json: unknown): ProviderError {
  const row = (Array.isArray(json) ? json[0] : json) as Row | null;
  const text = String(row?.errorMessage || row?.error || row?.error_message || "невідома помилка");
  return new ProviderError(`Portmone: ${text.slice(0, 200)}`);
}

export async function createPortmonePage(keys: PortmoneKeys, input: PaymentPageInput): Promise<{ externalId: null; pageUrl: string }> {
  const dt = requestTime(new Date());
  const billAmount = amountText(input.amountCents);
  const json = (await post({
    method: "createLinkPayment",
    payee: { payeeId: keys.payeeId, login: keys.login, dt, signature: portmoneSignature(keys, dt, input.attemptId, billAmount) },
    order: {
      description: input.description, shopOrderNumber: input.attemptId, billAmount, billCurrency: "UAH",
      successUrl: input.returnUrl, failureUrl: input.returnUrl, preauthFlag: "N", expTime: String(input.lifetimeSeconds),
    },
    payer: { lang: "uk" },
  })) as Row | null;
  const link = json?.linkPayment;
  if (typeof link !== "string" || !link.startsWith("https://")) throw failure(json);
  return { externalId: null, pageUrl: link };
}

async function rowsFor(keys: PortmoneKeys, attemptId: string, createdAt: Date): Promise<Row[]> {
  const json = await post({
    method: "result",
    params: {
      data: {
        login: keys.login, password: keys.password, payeeId: keys.payeeId, shopOrderNumber: attemptId, status: "",
        startDate: dayText(createdAt),
        endDate: dayText(new Date(Math.min(Date.now(), createdAt.getTime() + MAX_PERIOD_DAYS * DAY_MS))),
      },
    },
    id: "1",
  });
  // An error must never look like "not paid".
  if (!Array.isArray(json)) throw failure(json);
  return (json as Row[]).filter((row) => row.shopOrderNumber === attemptId);
}

/** One order number can have several transactions: failed tries, the payment, refunds. */
export function portmoneSnapshot(rows: Row[], amountCents: number): PaymentSnapshot & { billId: string | null } {
  const paid = rows.find((r) => r.status === "PAYED" && toCents(r.billAmount) > 0);
  const refundedCents = rows
    .filter((r) => r.status === "RETURN" || (r.status === "REJECTED" && toCents(r.billAmount) < 0))
    .reduce((sum, r) => sum + Math.abs(toCents(r.billAmount)), 0);
  if (paid && toCents(paid.billAmount) !== amountCents) throw new ProviderError("Portmone: сума не збігається з рахунком");
  const last = paid ?? rows[rows.length - 1];
  return {
    // A rejected card leaves the page open for another try until it expires.
    status: paid ? "paid" : rows.some((r) => r.status === "PREAUTH") ? "processing" : "created",
    paidCents: paid ? amountCents : 0,
    refundedCents: paid ? Math.min(refundedCents, amountCents) : 0,
    updatedAt: null,
    billId: paid ? String(paid.shopBillId) : null,
    details: textDetails({ card: last?.cardMask, bank: last?.cardBankName, method: last?.gateType, rrn: last?.rrn, error: paid ? "" : last?.errorMessage }),
  };
}

export async function portmoneStatus(keys: PortmoneKeys, attempt: { id: string; amountCents: number; createdAt: Date }) {
  return portmoneSnapshot(await rowsFor(keys, attempt.id, attempt.createdAt), attempt.amountCents);
}

/** Portmone cancels on the day of payment and refunds after it. Returns the refunded amount. */
export async function refundPortmone(keys: PortmoneKeys, attempt: { id: string; amountCents: number; createdAt: Date; paidAt: Date }): Promise<number> {
  const { billId } = await portmoneStatus(keys, attempt);
  if (!billId) throw new ProviderError("Portmone: оплату не знайдено");
  const json = await post({
    method: dayText(attempt.paidAt) === dayText(new Date()) ? "reject" : "return",
    params: {
      data: {
        login: keys.login, password: keys.password, payeeId: keys.payeeId, shopbillId: Number(billId),
        returnAmount: amountText(attempt.amountCents), message: "Повернення коштів",
      },
    },
    id: "1",
  });
  const row = (Array.isArray(json) ? json[0] : null) as Row | null;
  if (!row || String(row.errorCode || "0") !== "0" || !["RETURN", "REJECTED"].includes(String(row.status))) throw failure(json);
  return Math.min(Math.abs(toCents(row.billAmount)), attempt.amountCents);
}

/**
 * Checks both pairs of keys: the login and password with a status request, and the signing key
 * by creating a 1 UAH link that nobody receives and that expires in a minute.
 */
export async function testPortmone(keys: PortmoneKeys): Promise<string> {
  const attemptId = `test-${randomUUID()}`;
  await rowsFor(keys, attemptId, new Date());
  await createPortmonePage(keys, {
    attemptId, amountCents: 100, description: "Перевірка підключення", basket: [],
    returnUrl: "https://u-do-craft.store", webhookUrl: "", lifetimeSeconds: 60,
  });
  return `Підключено: Payee ID ${keys.payeeId}`;
}
