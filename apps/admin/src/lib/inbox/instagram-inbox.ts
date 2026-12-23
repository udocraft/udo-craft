import { createServiceClient } from "@/lib/supabase/service";
import { recordChannelMessage, resolveConversation } from "./conversations";
import { instagramProfile } from "./instagram-api";
import { storeInstagramMedia } from "./media";
import { mirrorToTeam } from "./team";

// https://developers.facebook.com/docs/instagram-platform/webhooks/examples
export interface InstagramEvent {
  sender?: { id: string };
  recipient?: { id: string };
  message?: {
    mid: string;
    text?: string;
    is_echo?: boolean;
    is_deleted?: boolean;
    is_unsupported?: boolean;
    attachments?: { type: string; payload?: { url?: string } }[];
  };
  postback?: { mid: string; title?: string; payload?: string };
}

const MEDIA_TYPES = new Set(["image", "video", "audio", "file"]);
const SHARED_LABEL: Record<string, string> = {
  story_mention: "Згадка в історії", ig_story: "Історія", story: "Історія",
  ig_reel: "Reels", reel: "Reels", ig_post: "Допис", share: "Допис",
};
/** An echo of our own reply can arrive before Instagram's id for it is saved. */
const ECHO_WINDOW_MS = 5 * 60_000;

async function contentOf(message: NonNullable<InstagramEvent["message"]>) {
  const lines = message.text ? [message.text] : [];
  const attachments: string[] = [];
  for (const { type, payload } of message.attachments ?? []) {
    const stored = payload?.url && MEDIA_TYPES.has(type) ? await storeInstagramMedia(payload.url) : null;
    if (stored) attachments.push(stored);
    else lines.push(`[${SHARED_LABEL[type] ?? "Вкладення"}] ${payload?.url ?? ""}`.trim());
  }
  if (!lines.length && !attachments.length) lines.push("[Повідомлення, яке видно лише в Instagram]");
  return { body: lines.join("\n"), attachments };
}

/** True when the echo is a reply this system sent. It is in the chat already. */
async function sentByUs(conversationId: string, message: NonNullable<InstagramEvent["message"]>): Promise<boolean> {
  const { data, error } = await createServiceClient()
    .from("messages")
    .select("external_id, body, attachments")
    .eq("conversation_id", conversationId)
    .eq("channel", "instagram")
    .eq("sender", "manager")
    .not("delivery_status", "is", null)
    .gte("created_at", new Date(Date.now() - ECHO_WINDOW_MS).toISOString());
  if (error) throw new Error(error.message);
  const text = message.text?.trim();
  return (data ?? []).some(
    (m) =>
      m.external_id === message.mid ||
      // A long reply goes out in parts, and a file Instagram cannot show goes out as its link.
      (text ? m.body.includes(text) || (m.attachments ?? []).includes(text) : (m.attachments ?? []).length > 0),
  );
}

export async function handleInstagramEvent(event: InstagramEvent): Promise<void> {
  const { message, postback } = event;
  if (!message && !postback) return; // Reactions and read receipts.

  if (message?.is_deleted) {
    // The client took the message back, so we may not keep it.
    const { error } = await createServiceClient()
      .from("messages")
      .update({ body: "[Повідомлення видалено]", attachments: [] })
      .eq("channel", "instagram")
      .eq("external_id", message.mid);
    if (error) throw new Error(error.message);
    return;
  }

  const echo = !!message?.is_echo;
  const clientId = echo ? event.recipient?.id : event.sender?.id;
  if (!clientId) return;

  const { data: known } = await createServiceClient()
    .from("conversation_identities").select("username")
    .eq("channel", "instagram").eq("external_id", clientId).maybeSingle();
  const profile = known?.username ? {} : await instagramProfile(clientId);
  const conversationId = await resolveConversation("instagram", clientId, profile.name || profile.username, profile.username);

  if (echo && (await sentByUs(conversationId, message!))) return;

  const content = message ? await contentOf(message) : { body: postback!.title || postback!.payload || "", attachments: [] };
  const stored = await recordChannelMessage({
    conversationId,
    channel: "instagram",
    accountId: clientId,
    externalId: (message ?? postback)!.mid,
    // An echo we did not send was typed by a manager in the Instagram app.
    sender: echo ? "manager" : "client",
    ...content,
  });
  if (stored) await mirrorToTeam(stored);
}
