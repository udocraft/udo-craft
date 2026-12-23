const encoder = new TextEncoder();

/** Telegram counts characters, Instagram counts UTF-8 bytes (a Cyrillic letter is two). */
export const TELEGRAM_TEXT_LIMIT = 4096;
export const INSTAGRAM_TEXT_LIMIT = 1000;
export const charLength = (text: string) => text.length;
export const byteLength = (text: string) => encoder.encode(text).length;

/** Splits text into parts no longer than `limit`, at a line or word break where possible. */
export function splitText(text: string, limit: number, measure: (text: string) => number = charLength): string[] {
  const parts: string[] = [];
  let rest = text.trim();
  while (rest) {
    if (measure(rest) <= limit) {
      parts.push(rest);
      break;
    }
    let size = 0;
    let end = 0;
    for (const char of rest) {
      const next = size + measure(char);
      if (next > limit) break;
      size = next;
      end += char.length;
    }
    const head = rest.slice(0, end);
    const breakAt = Math.max(head.lastIndexOf("\n"), head.lastIndexOf(" "));
    const cut = breakAt > end / 2 ? breakAt : end;
    parts.push(rest.slice(0, cut).trimEnd());
    rest = rest.slice(cut).trimStart();
  }
  return parts;
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function fileNameFromUrl(url: string): string {
  const last = url.split("?")[0].split("/").pop() || "file";
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}
