/** What a payment provider reports about one attempt, in one shape for both providers. */
export interface PaymentSnapshot {
  status: "created" | "processing" | "paid" | "failed" | "expired" | "cancelled";
  paidCents: number;
  refundedCents: number;
  updatedAt: string | null;
  details: Record<string, string>;
}

export interface BasketLine {
  name: string;
  qty: number;
  /** Price of one unit, in kopecks. */
  sum: number;
  code: string;
}

export interface PaymentPageInput {
  attemptId: string;
  amountCents: number;
  description: string;
  basket: BasketLine[];
  returnUrl: string;
  webhookUrl: string;
  lifetimeSeconds: number;
}

/** A message that is safe to show to staff. Never contains keys. */
export class ProviderError extends Error {}

const TIMEOUT_MS = 12_000;

export async function requestJson(name: string, url: string, init: RequestInit): Promise<{ status: number; body: unknown }> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    // The original error can contain the address with a key in it.
    throw new ProviderError(`${name} не відповідає`);
  }
  const text = await res.text();
  if (!text) return { status: res.status, body: null };
  try {
    return { status: res.status, body: JSON.parse(text) };
  } catch {
    throw new ProviderError(`${name}: неочікувана відповідь (HTTP ${res.status})`);
  }
}

/** Keeps only non-empty text values: details are stored and shown to staff. */
export function textDetails(values: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(values)
      .filter(([, v]) => (typeof v === "string" && v !== "") || typeof v === "number")
      .map(([k, v]) => [k, String(v)]),
  );
}
