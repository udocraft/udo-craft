import { isPaymentProvider, type PaymentProvider } from "./catalog";
import { closeMonobankPage, createMonobankPage, monobankStatus, refundMonobank } from "./monobank";
import { createPortmonePage, portmoneStatus, refundPortmone, type PortmoneKeys } from "./portmone";
import { ProviderError, type BasketLine, type PaymentPageInput, type PaymentSnapshot } from "./provider";
import { getIntegration, liveIntegration, type Db, type Integration } from "./store";

// Money moves here. Rules:
// - An order becomes paid only from the provider's own answer to our request, never from the
//   contents of a webhook or of the customer's return.
// - The database function payment_apply_status changes the attempt, the payment and the order together.

export type PaymentPurpose = "full" | "deposit" | "balance" | "custom";
export type PaymentStatus = "pending" | "processing" | "paid" | "partially_refunded" | "refunded" | "cancelled";

export interface Payment {
  id: string;
  lead_id: string | null;
  order_number: string;
  purpose: PaymentPurpose;
  amount_cents: number;
  status: PaymentStatus;
  paid_cents: number;
  refunded_cents: number;
  paid_at: string | null;
  created_at: string;
}

export interface PaymentAttempt {
  id: string;
  payment_id: string;
  provider: PaymentProvider;
  external_id: string | null;
  page_url: string | null;
  amount_cents: number;
  status: "created" | "processing" | "paid" | "refunded" | "failed" | "expired" | "cancelled";
  paid_cents: number;
  refunded_cents: number;
  basket: BasketLine[];
  details: Record<string, string>;
  expires_at: string;
  created_at: string;
}

/** Shown to staff as is. */
export class PaymentError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export interface SyncResult {
  status: PaymentStatus;
  /** Set when this check found new money or a refund: a note was added to the order chat. */
  messageId: string | null;
}

const PAGE_LIFETIME_SECONDS = 60 * 60;
/** Do not send a customer to a page that is about to close. */
const EXPIRY_MARGIN_MS = 2 * 60_000;
const REFUND_CLAIM_MS = 2 * 60_000;
const OPEN = ["created", "processing"];
const UNIQUE_VIOLATION = "23505";

async function single<T>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T | null> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data as T | null) ?? null;
}

export const getPayment = (db: Db, id: string) => single<Payment>(db.from("payments").select("*").eq("id", id).maybeSingle());

export const attemptsOf = async (db: Db, paymentIds: string[]) =>
  (await single<PaymentAttempt[]>(
    db.from("payment_attempts").select("*").in("payment_id", paymentIds).order("created_at", { ascending: false }),
  )) ?? [];

export async function livePaymentProvider(db: Db): Promise<Integration | null> {
  return (await liveIntegration(db, "monobank")) ?? (await liveIntegration(db, "portmone"));
}

const portmoneKeys = ({ secrets, config }: Integration): PortmoneKeys => ({
  payeeId: String(config.payee_id ?? ""), login: String(config.login ?? ""), password: secrets.password, signKey: secrets.sign_key,
});

// ── Creating a link (staff) ─────────────────────────────────────────────────

export function amountFor(purpose: PaymentPurpose, totalCents: number, alreadyPaidCents: number, customCents?: number): number {
  const left = totalCents - alreadyPaidCents;
  const amount = purpose === "custom" ? Math.round(customCents ?? 0) : purpose === "deposit" ? Math.ceil(totalCents / 2) : left;
  if (totalCents <= 0) throw new PaymentError(400, "Спочатку вкажіть суму замовлення");
  if (left <= 0) throw new PaymentError(400, "Замовлення вже оплачено");
  if (amount < 100) throw new PaymentError(400, "Мінімальна сума — 1 ₴");
  if (amount > left) throw new PaymentError(400, "Сума більша за залишок до оплати");
  return amount;
}

export async function createPayment(
  db: Db, input: { leadId: string; purpose: PaymentPurpose; customCents?: number; userId?: string },
): Promise<Payment> {
  if (!(await livePaymentProvider(db))) throw new PaymentError(400, "Увімкніть monobank або Portmone: Налаштування → Інтеграції");
  const lead = await single<{ total_amount_cents: number | null; payment_amount_cents: number | null }>(
    db.from("leads").select("total_amount_cents, payment_amount_cents").eq("id", input.leadId).maybeSingle(),
  );
  if (!lead) throw new PaymentError(404, "Замовлення не знайдено");
  const amount = amountFor(input.purpose, lead.total_amount_cents ?? 0, lead.payment_amount_cents ?? 0, input.customCents);
  const { data, error } = await db.from("payments").insert({
    lead_id: input.leadId, order_number: input.leadId.slice(0, 8).toUpperCase(), purpose: input.purpose,
    amount_cents: amount, created_by: input.userId ?? null,
  }).select().single();
  if (error?.code === UNIQUE_VIOLATION) throw new PaymentError(409, "У замовлення вже є активне посилання. Скасуйте його, щоб створити нове");
  if (error) throw new Error(error.message);
  return data as Payment;
}

// ── Checking a payment ──────────────────────────────────────────────────────

async function applyStatus(db: Db, attemptId: string, snapshot: PaymentSnapshot): Promise<SyncResult> {
  const { data, error } = await db.rpc("payment_apply_status", {
    p_attempt_id: attemptId, p_status: snapshot.status, p_paid_cents: snapshot.paidCents, p_refunded_cents: snapshot.refundedCents,
    p_provider_updated_at: snapshot.updatedAt, p_details: snapshot.details,
  });
  if (error) throw new Error(`Payment status not saved: ${error.message}`);
  if (!data) throw new Error("Payment attempt not found");
  return { status: data.status, messageId: data.message_id };
}

async function askProvider(db: Db, attempt: PaymentAttempt): Promise<PaymentSnapshot> {
  // Not only the live one: a payment started before a switch is still finished here.
  const integration = await getIntegration(db, attempt.provider);
  if (!integration) throw new ProviderError(`Немає ключів ${attempt.provider}`);
  if (attempt.provider === "monobank") {
    return monobankStatus(integration.secrets.token, attempt.external_id!, { attemptId: attempt.id, amountCents: attempt.amount_cents });
  }
  const snapshot = await portmoneStatus(portmoneKeys(integration), {
    id: attempt.id, amountCents: attempt.amount_cents, createdAt: new Date(attempt.created_at),
  });
  // Portmone has no "expired" status of its own.
  return snapshot.status === "created" && Date.parse(attempt.expires_at) < Date.now() ? { ...snapshot, status: "expired" } : snapshot;
}

async function syncAttempt(db: Db, attempt: PaymentAttempt): Promise<SyncResult> {
  // The customer never received a page for it.
  if (!attempt.page_url) {
    return applyStatus(db, attempt.id, { status: "failed", paidCents: 0, refundedCents: 0, updatedAt: null, details: {} });
  }
  return applyStatus(db, attempt.id, await askProvider(db, attempt));
}

/** For webhooks, which name an attempt. Null when it is not one of ours. */
export async function syncByAttemptId(db: Db, attemptId: string): Promise<SyncResult | null> {
  const attempt = await single<PaymentAttempt>(db.from("payment_attempts").select("*").eq("id", attemptId).maybeSingle());
  return attempt?.page_url ? syncAttempt(db, attempt) : null;
}

/** Checks the newest attempt. */
export async function syncPayment(db: Db, paymentId: string): Promise<SyncResult | null> {
  const [attempt] = await attemptsOf(db, [paymentId]);
  return attempt?.page_url ? syncAttempt(db, attempt) : null;
}

/** Finds payments whose notification never arrived. */
export async function reconcilePayments(db: Db, days = 3): Promise<{ checked: number; failed: number; messageIds: string[] }> {
  const attempts = (await single<PaymentAttempt[]>(
    db.from("payment_attempts").select("*").not("page_url", "is", null).in("status", [...OPEN, "failed", "expired", "cancelled"])
      .gt("created_at", new Date(Date.now() - days * 24 * 60 * 60_000).toISOString()).order("created_at", { ascending: false }).limit(200),
  )) ?? [];
  const messageIds: string[] = [];
  let failed = 0;
  for (let i = 0; i < attempts.length; i += 5) {
    const results = await Promise.allSettled(attempts.slice(i, i + 5).map((a) => syncAttempt(db, a)));
    for (const result of results) {
      if (result.status === "rejected") failed += 1;
      else if (result.value.messageId) messageIds.push(result.value.messageId);
    }
  }
  return { checked: attempts.length, failed, messageIds };
}

// ── Paying (customer) ───────────────────────────────────────────────────────

type OrderItem = { quantity: number; unit_price_cents: number | null; print_cost_cents: number | null; size: string | null; color: string | null; products: { name: string } | null };

/** Receipt lines. A receipt must add up to the exact amount, so anything else becomes one line. */
export function basketFor(payment: Pick<Payment, "purpose" | "amount_cents" | "order_number">, items: OrderItem[]): BasketLine[] {
  const lines = items.map((item, i) => ({
    name: [item.products?.name ?? "Виріб з друком", item.color, item.size].filter(Boolean).join(", ").slice(0, 128),
    qty: item.quantity, sum: (item.unit_price_cents ?? 0) + (item.print_cost_cents ?? 0), code: `${payment.order_number}-${i + 1}`,
  }));
  const adds = lines.reduce((sum, line) => sum + line.sum * line.qty, 0) === payment.amount_cents;
  if (lines.length && adds && lines.every((line) => line.sum > 0)) return lines;
  const name = payment.purpose === "deposit" ? "Передплата за замовлення" : "Оплата замовлення";
  return [{ name: `${name} № ${payment.order_number}`, qty: 1, sum: payment.amount_cents, code: payment.order_number }];
}

export type StartResult = { url: string; messageId?: string | null } | { status: PaymentStatus; messageId?: string | null };

/** The page where the customer pays: the open one if there is one, so a second click cannot pay twice. */
export async function startPayment(db: Db, paymentId: string, urls: { returnUrl: string; webhookUrl: string }): Promise<StartResult> {
  const payment = await getPayment(db, paymentId);
  if (!payment) throw new PaymentError(404, "Payment not found");
  if (payment.status !== "pending" && payment.status !== "processing") return { status: payment.status };

  const [last] = await attemptsOf(db, [paymentId]);
  if (last && OPEN.includes(last.status)) {
    if (!last.page_url && Date.now() - Date.parse(last.created_at) < 30_000) throw new PaymentError(409, "Payment page is being created");
    const checked = await syncAttempt(db, last);
    if (checked.status !== "pending") return checked;
    const now = (await attemptsOf(db, [paymentId]))[0];
    if (now.page_url && now.status === "created" && Date.parse(now.expires_at) - EXPIRY_MARGIN_MS > Date.now()) return { url: now.page_url };
    if (OPEN.includes(now.status)) await closeAttempt(db, now);
  }

  const integration = await livePaymentProvider(db);
  if (!integration || !isPaymentProvider(integration.provider)) throw new PaymentError(503, "Card payments are not available");

  const items = payment.lead_id
    ? (await single<OrderItem[]>(
        db.from("order_items").select("quantity, unit_price_cents, print_cost_cents, size, color, products(name)").eq("lead_id", payment.lead_id),
      )) ?? []
    : [];
  const basket = basketFor(payment, items);
  const { data: attempt, error } = await db.from("payment_attempts").insert({
    payment_id: paymentId, provider: integration.provider, amount_cents: payment.amount_cents, basket,
    expires_at: new Date(Date.now() + PAGE_LIFETIME_SECONDS * 1000).toISOString(),
  }).select().single();
  if (error?.code === UNIQUE_VIOLATION) throw new PaymentError(409, "Payment page is being created");
  if (error) throw new Error(error.message);

  const input: PaymentPageInput = {
    attemptId: attempt.id, amountCents: payment.amount_cents, basket,
    description: `Замовлення № ${payment.order_number}, U:DO`,
    ...urls,
    lifetimeSeconds: PAGE_LIFETIME_SECONDS,
  };
  try {
    const page = integration.provider === "monobank"
      ? await createMonobankPage(integration.secrets.token, input)
      : await createPortmonePage(portmoneKeys(integration), input);
    const { error: saveError } = await db.from("payment_attempts")
      .update({ page_url: page.pageUrl, external_id: page.externalId }).eq("id", attempt.id);
    if (saveError) throw new Error(saveError.message);
    return { url: page.pageUrl };
  } catch (err) {
    const message = err instanceof ProviderError ? err.message : "Помилка сервера";
    await db.from("payment_attempts").update({ status: "failed", details: { error: message } }).eq("id", attempt.id).eq("status", "created");
    throw err;
  }
}

/** Portmone cannot close a page early: it stops working by itself within the hour. */
async function closeAttempt(db: Db, attempt: PaymentAttempt): Promise<void> {
  if (attempt.provider === "monobank" && attempt.external_id) {
    const integration = await getIntegration(db, "monobank");
    if (integration) await closeMonobankPage(integration.secrets.token, attempt.external_id);
  }
  await single(db.from("payment_attempts").update({ status: "cancelled" }).eq("id", attempt.id).in("status", OPEN));
}

// ── Cancelling and refunding (staff) ────────────────────────────────────────

export async function cancelPayment(db: Db, paymentId: string): Promise<SyncResult> {
  const payment = await getPayment(db, paymentId);
  if (!payment) throw new PaymentError(404, "Платіж не знайдено");
  if (payment.status !== "pending" && payment.status !== "processing") throw new PaymentError(409, "Цей платіж уже завершено");
  const [last] = await attemptsOf(db, [paymentId]);
  if (last && OPEN.includes(last.status)) {
    try {
      const checked = await syncAttempt(db, last);
      if (checked.status === "processing") throw new PaymentError(409, "Клієнт саме оплачує. Спробуйте за кілька хвилин");
      if (checked.status !== "pending") return checked;
      if (last.page_url) await closeAttempt(db, last);
    } catch (err) {
      // With the old keys gone nobody can ask any more; the page itself has closed by now.
      if (!(err instanceof ProviderError) || Date.parse(last.expires_at) > Date.now()) throw err;
      await single(db.from("payment_attempts").update({ status: "expired" }).eq("id", last.id).in("status", OPEN));
    }
  }
  await single(db.from("payments").update({ status: "cancelled" }).eq("id", paymentId).eq("status", "pending"));
  return { status: "cancelled", messageId: null };
}

/** Returns the whole payment to the card. */
export async function refundPayment(db: Db, paymentId: string): Promise<SyncResult> {
  const paid = (await attemptsOf(db, [paymentId])).filter((a) => a.paid_cents > a.refunded_cents);
  if (!paid.length) throw new PaymentError(409, "Немає коштів для повернення");
  const attempt = paid[0];

  // One refund at a time, also when two people click.
  const claimed = await single(
    db.from("payment_attempts").update({ refund_claimed_at: new Date().toISOString() }).eq("id", attempt.id)
      .or(`refund_claimed_at.is.null,refund_claimed_at.lt.${new Date(Date.now() - REFUND_CLAIM_MS).toISOString()}`)
      .select("id").maybeSingle(),
  );
  if (!claimed) throw new PaymentError(409, "Повернення вже виконується. Оновіть статус за дві хвилини");

  // A previous try may have worked although its answer was lost.
  const before = await askProvider(db, attempt);
  if (before.refundedCents > 0) return applyStatus(db, attempt.id, before);

  const integration = (await getIntegration(db, attempt.provider))!;
  if (attempt.provider === "monobank") {
    await refundMonobank(integration.secrets.token, attempt.external_id!, attempt.id, attempt.basket);
    // The bank may need a moment; its webhook reports the rest.
    return applyStatus(db, attempt.id, await askProvider(db, attempt));
  }
  const payment = (await getPayment(db, paymentId))!;
  const refundedCents = await refundPortmone(portmoneKeys(integration), {
    id: attempt.id, amountCents: attempt.amount_cents, createdAt: new Date(attempt.created_at), paidAt: new Date(payment.paid_at ?? Date.now()),
  });
  return applyStatus(db, attempt.id, { ...before, refundedCents });
}
