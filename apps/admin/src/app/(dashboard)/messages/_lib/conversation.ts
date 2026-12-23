import type { Channel, ExternalChannel } from "@/lib/inbox/channel";

export interface Message {
  id: string;
  lead_id: string | null;
  conversation_id: string;
  body: string;
  sender: "client" | "manager";
  sender_email?: string | null;
  created_at: string;
  read_at?: string | null;
  attachments?: string[] | null;
  channel?: string | null;
  delivery_status?: "sending" | "sent" | "failed" | null;
  delivery_error?: string | null;
}

export interface Order {
  id: string;
  status: string;
  notes?: string | null;
  total_amount_cents: number;
  created_at: string;
  customer_data: {
    name?: string;
    email?: string;
    phone?: string;
    company?: string;
    message?: string;
    attachments?: string[];
  };
}

export interface Conversation {
  id: string;
  display_name: string | null;
  last_activity_at: string;
  last_client_channel: string | null;
  identities: { channel: ExternalChannel; username: string | null; last_inbound_at: string | null; blocked_at: string | null }[];
  orders: Order[];
  last_message: Pick<Message, "id" | "body" | "sender" | "channel" | "attachments" | "created_at"> | null;
  unread: number;
}

export const CHANNELS: Record<Channel, { short: string; label: string; className: string }> = {
  telegram: { short: "TG", label: "Telegram", className: "bg-sky-100 text-sky-700" },
  instagram: { short: "IG", label: "Instagram", className: "bg-pink-100 text-pink-700" },
  web: { short: "Web", label: "Сайт", className: "bg-slate-100 text-slate-600" },
};

const CLOSED = new Set(["completed", "archived", "draft"]);
const PLACEHOLDER_EMAIL = /(\.placeholder|\.invalid)$/i;

/** The newest order still in work, else the newest one. */
export const mainOrder = (c: Conversation): Order | undefined => c.orders.find((o) => !CLOSED.has(o.status)) ?? c.orders[0];

export function nameOf(c: Conversation): string {
  const username = c.identities.find((i) => i.username)?.username;
  return mainOrder(c)?.customer_data?.name || c.display_name || (username ? `@${username}` : "Клієнт");
}

export const realEmail = (email?: string) => (email && !PLACEHOLDER_EMAIL.test(email) ? email : undefined);

export function subtitleOf(c: Conversation): string {
  const data = mainOrder(c)?.customer_data;
  const username = c.identities.find((i) => i.username)?.username;
  return data?.company || realEmail(data?.email) || (username ? `@${username}` : "");
}

/** Channels a reply can go to. The website chat exists only inside an order. */
export function channelsOf(c: Conversation): Channel[] {
  return [...new Set<Channel>([...c.identities.map((i) => i.channel), ...(c.orders.length ? (["web"] as const) : [])])];
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** What a manager should know before writing to this channel, if anything. */
export function channelWarning(c: Conversation, channel: Channel, now = Date.now()): string | null {
  const identity = c.identities.find((i) => i.channel === channel);
  if (!identity) return null;
  if (identity.blocked_at) return "Клієнт заблокував бота. Повідомлення не дійде, доки він не напише знову.";
  if (channel === "instagram" && identity.last_inbound_at && now - Date.parse(identity.last_inbound_at) > DAY_MS) {
    return "Минуло понад 24 години від останнього повідомлення клієнта. Instagram може не прийняти відповідь.";
  }
  return null;
}

export const isStatusNote = (m: Message) => m.sender === "manager" && /Статус змінено:/.test(m.body ?? "");
export const initials = (name: string) => (name || "?").split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
export const fileLabel = (url: string) => {
  const last = url.split("?")[0].split("/").pop() || "Файл";
  try { return decodeURIComponent(last); } catch { return last; }
};
