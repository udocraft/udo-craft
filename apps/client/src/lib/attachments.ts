import { ALLOWED_MIME_TYPES, validateFile } from "@/lib/validate-file";

/** For the file picker: exactly what the server takes. */
export const ATTACHMENT_ACCEPT = [...ALLOWED_MIME_TYPES].join(",");

/** The host refuses bodies over 4.5 MB, and the endpoint takes ten requests a minute. */
const BATCH_BYTES = 4 * 1024 * 1024;
const BATCH_FILES = 5;

/** Splits picked files into those the server takes and those it would refuse. */
export function sortFiles(files: readonly File[]): { accepted: File[]; refused: File[] } {
  const accepted: File[] = [];
  const refused: File[] = [];
  for (const file of files) (validateFile(file).valid ? accepted : refused).push(file);
  return { accepted, refused };
}

export function batches(files: readonly File[]): File[][] {
  const result: File[][] = [];
  let bytes = 0;
  for (const file of files) {
    const last = result[result.length - 1];
    if (last && last.length < BATCH_FILES && bytes + file.size <= BATCH_BYTES) {
      last.push(file);
      bytes += file.size;
    } else {
      result.push([file]);
      bytes = file.size;
    }
  }
  return result;
}

/** Thrown when a file is not stored, so nothing is sent without it. */
export class AttachmentError extends Error {
  constructor(readonly fileName: string) {
    super(`Not uploaded: ${fileName}`);
  }
}

/** Addresses of files already stored: trying again uploads only the missing ones. */
const stored = new WeakMap<File, string>();

export async function uploadAttachments(files: readonly File[], endpoint: "/api/upload" | "/api/cabinet/upload"): Promise<string[]> {
  for (const batch of batches(files.filter((f) => !stored.has(f)))) {
    const form = new FormData();
    batch.forEach((f) => form.append("files", f));
    let urls: string[] = [];
    try {
      const res = await fetch(endpoint, { method: "POST", body: form });
      const data = res.ok ? ((await res.json()) as { urls?: string[]; results?: { url: string }[] }) : {};
      urls = data.urls ?? data.results?.map((r) => r.url) ?? [];
    } catch {
      // reported below
    }
    if (urls.length !== batch.length) throw new AttachmentError(batch.map((f) => f.name).join(", "));
    batch.forEach((f, i) => stored.set(f, urls[i]));
  }
  return files.map((f) => stored.get(f)!);
}
