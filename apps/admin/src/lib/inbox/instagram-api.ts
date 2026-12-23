import { createHash, createHmac } from "node:crypto";
import { secretsMatch } from "@/lib/security/webhook-auth";
import { createServiceClient } from "@/lib/supabase/service";

// Instagram API with Instagram Login: no Facebook Page needed.
// https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/messaging-api
const HOST = "https://graph.instagram.com";
const API = `${HOST}/v27.0`;
const PROVIDER = "instagram";
const DAY_MS = 24 * 60 * 60 * 1000;

export type GraphResult<T> = { ok: true; data: T } | { ok: false; error: string; code?: number };

async function graph<T>(url: string, init?: RequestInit): Promise<GraphResult<T>> {
  try {
    const res = await fetch(url, init);
    const body = await res.json().catch(() => ({}));
    if (res.ok && !body?.error) return { ok: true, data: body as T };
    return { ok: false, error: String(body?.error?.message ?? `HTTP ${res.status}`), code: body?.error?.code };
  } catch {
    return { ok: false, error: "Instagram недоступний" };
  }
}

/** X-Hub-Signature-256 is "sha256=" plus the HMAC of the raw body with the app secret. */
export function validInstagramSignature(rawBody: string, header: string | null, appSecret: string): boolean {
  return secretsMatch(header, `sha256=${createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex")}`);
}

const seedHash = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * The token from the environment starts the chain; renewed tokens live in the database.
 * Putting a different token in the environment replaces the stored one.
 */
export async function instagramToken(): Promise<string | null> {
  const seed = process.env.INSTAGRAM_ACCESS_TOKEN?.trim();
  if (!seed) return null;
  const { data } = await createServiceClient()
    .from("integration_tokens")
    .select("access_token, seed_hash")
    .eq("provider", PROVIDER)
    .maybeSingle();
  return data?.seed_hash === seedHash(seed) ? data.access_token : seed;
}

/** Tokens last 60 days and can be renewed once they are a day old. */
export async function renewInstagramToken(): Promise<GraphResult<{ expires_at: string }>> {
  const seed = process.env.INSTAGRAM_ACCESS_TOKEN?.trim();
  const token = await instagramToken();
  if (!seed || !token) return { ok: false, error: "INSTAGRAM_ACCESS_TOKEN is not configured" };
  const renewed = await graph<{ access_token: string; expires_in: number }>(
    `${HOST}/refresh_access_token?${new URLSearchParams({ grant_type: "ig_refresh_token", access_token: token })}`,
  );
  if (!renewed.ok) return renewed;
  const expires_at = new Date(Date.now() + renewed.data.expires_in * 1000).toISOString();
  const { error } = await createServiceClient().from("integration_tokens").upsert({
    provider: PROVIDER,
    access_token: renewed.data.access_token,
    seed_hash: seedHash(seed),
    expires_at,
    updated_at: new Date().toISOString(),
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, data: { expires_at } };
}

async function authorized<T>(path: string, init: { method?: string; body?: object } = {}): Promise<GraphResult<T>> {
  const token = await instagramToken();
  if (!token) return { ok: false, error: "Instagram не підключено" };
  return graph<T>(`${API}${path}`, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${token}`, ...(init.body ? { "Content-Type": "application/json" } : {}) },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });
}

export async function instagramProfile(userId: string): Promise<{ name?: string; username?: string }> {
  const res = await authorized<{ name?: string; username?: string }>(`/${encodeURIComponent(userId)}?fields=name,username`);
  return res.ok ? res.data : {};
}

export function subscribeInstagram() {
  return authorized<{ success: boolean }>("/me/subscribed_apps?subscribed_fields=messages,messaging_postbacks", { method: "POST" });
}

/**
 * Fields for a late reply. Meta allows answers up to 7 days after the client's message, written
 * by a person, but only after it approves the Human Agent feature for the app.
 */
export function replyWindowFields(lastInboundAt: string | null | undefined, now = Date.now()): object {
  const late = !!lastInboundAt && now - Date.parse(lastInboundAt) > DAY_MS;
  return late && process.env.INSTAGRAM_HUMAN_AGENT === "true" ? { messaging_type: "MESSAGE_TAG", tag: "HUMAN_AGENT" } : {};
}

type InstagramPart = { text: string } | { url: string };

/** Meta fetches the file itself. Types it does not accept go as a link. */
function messageBody(part: InstagramPart): object {
  if ("text" in part) return { text: part.text };
  const ext = part.url.split("?")[0].split(".").pop()?.toLowerCase() ?? "";
  if (["jpg", "jpeg", "png"].includes(ext)) return { attachments: [{ type: "image", payload: { url: part.url } }] };
  if (["mp4", "mov", "webm", "avi"].includes(ext)) return { attachment: { type: "video", payload: { url: part.url } } };
  if (["m4a", "aac", "wav"].includes(ext)) return { attachment: { type: "audio", payload: { url: part.url } } };
  if (ext === "pdf") return { attachment: { type: "file", payload: { url: part.url } } };
  return { text: part.url };
}

export function sendInstagram(userId: string, part: InstagramPart, lastInboundAt: string | null | undefined) {
  return authorized<{ message_id: string }>("/me/messages", {
    method: "POST",
    body: { recipient: { id: userId }, message: messageBody(part), ...replyWindowFields(lastInboundAt) },
  });
}
