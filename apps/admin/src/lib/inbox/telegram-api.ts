export interface TelegramResult<T = unknown> {
  ok: boolean;
  result?: T;
  error_code?: number;
  description?: string;
  parameters?: { retry_after?: number };
}

const MAX_WAIT_SECONDS = 5;

async function call<T>(token: string, method: string, init: () => RequestInit): Promise<TelegramResult<T>> {
  const send = async (): Promise<TelegramResult<T>> => {
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", ...init() });
      return (await res.json()) as TelegramResult<T>;
    } catch {
      // The error text can contain the URL, and the URL contains the token.
      return { ok: false, description: "Telegram недоступний" };
    }
  };
  const first = await send();
  const wait = first.parameters?.retry_after;
  if (first.ok || first.error_code !== 429 || !wait || wait > MAX_WAIT_SECONDS) return first;
  await new Promise((resolve) => setTimeout(resolve, wait * 1000));
  return send();
}

/** Calls a Bot API method. Never throws; check `ok`. */
export function telegram<T = unknown>(token: string, method: string, body: object): Promise<TelegramResult<T>> {
  return call<T>(token, method, () => ({
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }));
}

export interface OutgoingFile {
  bytes: ArrayBuffer;
  name: string;
  type: string;
}

const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

/** Uploads a file: as a photo when Telegram can show it, otherwise as a document. */
export function sendTelegramFile(
  token: string,
  chat: { chat_id: string; message_thread_id?: number },
  file: OutgoingFile,
): Promise<TelegramResult<{ message_id: number }>> {
  const asPhoto = PHOTO_TYPES.has(file.type) && file.bytes.byteLength <= MAX_PHOTO_BYTES;
  return call(token, asPhoto ? "sendPhoto" : "sendDocument", () => {
    const form = new FormData();
    form.set("chat_id", chat.chat_id);
    if (chat.message_thread_id) form.set("message_thread_id", String(chat.message_thread_id));
    form.set(asPhoto ? "photo" : "document", new Blob([file.bytes], { type: file.type }), file.name);
    return { body: form };
  });
}

// ── Incoming message shape (only the fields we read) ────────────────────────

export interface TelegramUser {
  id: number;
  is_bot?: boolean;
  first_name?: string;
  last_name?: string;
  username?: string;
}

interface TelegramFileRef {
  file_id: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
}

export interface TelegramMessage {
  message_id: number;
  message_thread_id?: number;
  chat: { id: number; type: string };
  from?: TelegramUser;
  text?: string;
  caption?: string;
  photo?: TelegramFileRef[];
  document?: TelegramFileRef;
  video?: TelegramFileRef;
  voice?: TelegramFileRef;
  audio?: TelegramFileRef;
  video_note?: TelegramFileRef;
  sticker?: { emoji?: string };
  location?: { latitude: number; longitude: number };
  contact?: { phone_number: string; first_name?: string };
}

export interface IncomingFile {
  fileId: string;
  name: string;
  type: string;
  size: number;
}

export function filesOf(message: TelegramMessage): IncomingFile[] {
  const files: IncomingFile[] = [];
  const add = (ref: TelegramFileRef | undefined, name: string, type: string) => {
    if (ref) {
      files.push({ fileId: ref.file_id, name: ref.file_name ?? name, type: ref.mime_type ?? type, size: ref.file_size ?? 0 });
    }
  };
  add(message.photo?.at(-1), "photo.jpg", "image/jpeg");
  add(message.document, "file", "application/octet-stream");
  add(message.video, "video.mp4", "video/mp4");
  add(message.voice, "voice.ogg", "audio/ogg");
  add(message.audio, "audio.mp3", "audio/mpeg");
  add(message.video_note, "video.mp4", "video/mp4");
  return files;
}

/** Text of a message, including short descriptions of things that are neither text nor file. */
export function textOf(message: TelegramMessage): string {
  if (message.text || message.caption) return (message.text || message.caption)!.trim();
  if (message.sticker) return message.sticker.emoji || "[Стікер]";
  if (message.location) return `📍 https://maps.google.com/?q=${message.location.latitude},${message.location.longitude}`;
  if (message.contact) return `☎️ ${[message.contact.first_name, message.contact.phone_number].filter(Boolean).join(" ")}`;
  return "";
}

export function displayName(user: TelegramUser | undefined): string {
  return [user?.first_name, user?.last_name].filter(Boolean).join(" ") || user?.username || "Telegram";
}
