import { createServiceClient } from "@/lib/supabase/service";
import { hostMatches } from "@/lib/net/safe-fetch";
import { fileNameFromUrl } from "./text";
import { telegram, type IncomingFile, type OutgoingFile } from "./telegram-api";

// The same bucket the customer cabinet uses for chat files.
const BUCKET = "attachments";
/** Telegram does not let bots download anything bigger. */
export const MAX_TELEGRAM_DOWNLOAD = 20 * 1024 * 1024;
const MAX_REMOTE_BYTES = 25 * 1024 * 1024;
const META_MEDIA_HOSTS = ["*.fbsbx.com", "*.fbcdn.net", "*.cdninstagram.com"];

async function store(bytes: ArrayBuffer, name: string, type: string): Promise<string | null> {
  const safeName = name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80) || "file";
  const path = `messages/${crypto.randomUUID()}/${safeName}`;
  const storage = createServiceClient().storage.from(BUCKET);
  const { error } = await storage.upload(path, bytes, { contentType: type, upsert: false });
  if (error) {
    console.error("[inbox] file not stored:", error.message);
    return null;
  }
  return storage.getPublicUrl(path).data.publicUrl;
}

/** Copies a Telegram file to our storage. File ids only work for the bot that received them. */
export async function storeTelegramFile(token: string, file: IncomingFile): Promise<string | null> {
  if (file.size > MAX_TELEGRAM_DOWNLOAD) return null;
  const info = await telegram<{ file_path?: string }>(token, "getFile", { file_id: file.fileId });
  if (!info.ok || !info.result?.file_path) return null;
  try {
    const res = await fetch(`https://api.telegram.org/file/bot${token}/${info.result.file_path}`);
    if (!res.ok) return null;
    return await store(await res.arrayBuffer(), file.name, file.type);
  } catch {
    return null;
  }
}

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
  "video/mp4": "mp4", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/aac": "aac", "application/pdf": "pdf",
};

/** Copies Instagram media to our storage, because Meta's links stop working after a while. */
export async function storeInstagramMedia(url: string): Promise<string | null> {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !hostMatches(parsed.hostname, META_MEDIA_HOSTS)) return null;
    const res = await fetch(parsed, { redirect: "error" });
    if (!res.ok || Number(res.headers.get("content-length") ?? 0) > MAX_REMOTE_BYTES) return null;
    const type = (res.headers.get("content-type") ?? "application/octet-stream").split(";")[0];
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength > MAX_REMOTE_BYTES) return null;
    return await store(bytes, `instagram.${EXTENSIONS[type] ?? "bin"}`, type);
  } catch {
    return null;
  }
}

/** True only for files in our own Supabase storage. Everything the server fetches must pass this. */
export function isOwnFile(url: string): boolean {
  try {
    const parsed = new URL(url);
    const own = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    return parsed.origin === own.origin && parsed.pathname.startsWith("/storage/v1/object/public/");
  } catch {
    return false;
  }
}

export async function loadOwnFile(url: string): Promise<OutgoingFile | null> {
  if (!isOwnFile(url)) return null;
  try {
    const res = await fetch(url, { redirect: "error" });
    if (!res.ok) return null;
    return {
      bytes: await res.arrayBuffer(),
      name: fileNameFromUrl(url),
      type: (res.headers.get("content-type") ?? "application/octet-stream").split(";")[0],
    };
  } catch {
    return null;
  }
}
