import { createServiceClient } from "@/lib/supabase/service";
import type { ExternalChannel } from "./channel";

export interface Identity {
  channel: ExternalChannel;
  external_id: string;
  username: string | null;
  last_inbound_at: string | null;
  blocked_at: string | null;
}

export interface StoredMessage {
  id: string;
  lead_id: string | null;
  conversation_id: string | null;
  body: string;
  sender: "client" | "manager";
  sender_email: string | null;
  channel: string | null;
  attachments: string[] | null;
  created_at: string;
  external_id: string | null;
  delivery_status: "sending" | "sent" | "failed" | null;
  delivery_error: string | null;
  delivered_parts: number;
  team_message_id: number | null;
}

const UNIQUE_VIOLATION = "23505";
const ACTIVE_STATUSES = ["new", "in_progress", "production"];

export async function resolveConversation(channel: ExternalChannel, externalId: string, name?: string, username?: string) {
  const { data, error } = await createServiceClient().rpc("resolve_conversation", {
    p_channel: channel,
    p_external_id: externalId,
    p_name: name ?? null,
    p_username: username ?? null,
  });
  if (error || !data) throw new Error(`Conversation not resolved: ${error?.message ?? "empty result"}`);
  return data as string;
}

export async function identitiesOf(conversationId: string): Promise<Identity[]> {
  const { data, error } = await createServiceClient()
    .from("conversation_identities")
    .select("channel, external_id, username, last_inbound_at, blocked_at")
    .eq("conversation_id", conversationId)
    .order("last_inbound_at", { ascending: false, nullsFirst: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Identity[];
}

/** The order a chat message most likely belongs to: the newest one still being worked on. */
export async function activeOrderId(conversationId: string): Promise<string | null> {
  const { data } = await createServiceClient()
    .from("leads")
    .select("id")
    .eq("conversation_id", conversationId)
    .in("status", ACTIVE_STATUSES)
    .order("created_at", { ascending: false })
    .limit(1);
  return data?.[0]?.id ?? null;
}

/** An answer from any place (admin, team group, Instagram app) means the client's messages were seen. */
export async function markClientMessagesRead(conversationId: string): Promise<void> {
  const { error } = await createServiceClient()
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .eq("sender", "client")
    .is("read_at", null);
  if (error) console.error("[inbox] messages not marked as read:", error.message);
}

/**
 * Stores a message from Telegram or Instagram. Returns null when it is already stored:
 * both services send the same webhook again after a slow or failed answer.
 */
export async function recordChannelMessage(input: {
  conversationId: string;
  channel: ExternalChannel;
  accountId: string;
  externalId: string;
  sender: "client" | "manager";
  body: string;
  attachments: string[];
}): Promise<StoredMessage | null> {
  const db = createServiceClient();
  const { data, error } = await db
    .from("messages")
    .insert({
      conversation_id: input.conversationId,
      lead_id: await activeOrderId(input.conversationId),
      channel: input.channel,
      external_id: input.externalId,
      sender: input.sender,
      body: input.body,
      attachments: input.attachments,
      ...(input.sender === "manager" ? { delivery_status: "sent" } : {}),
    })
    .select()
    .single();
  if (error?.code === UNIQUE_VIOLATION) return null;
  if (error) throw new Error(`Message not stored: ${error.message}`);
  if (input.sender === "client") {
    // A message from the client also means the bot is not blocked any more.
    await db
      .from("conversation_identities")
      .update({ last_inbound_at: new Date().toISOString(), blocked_at: null })
      .eq("channel", input.channel)
      .eq("external_id", input.accountId);
  } else {
    await markClientMessagesRead(input.conversationId);
  }
  return data as StoredMessage;
}
