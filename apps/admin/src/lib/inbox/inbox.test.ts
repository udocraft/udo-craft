import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pickChannel } from "./channel";
import { replyWindowFields, validInstagramSignature } from "./instagram-api";
import { isOwnFile } from "./media";
import { statusTextForClient } from "./order-status";
import { filesOf, textOf, type TelegramMessage } from "./telegram-api";
import { byteLength, escapeHtml, INSTAGRAM_TEXT_LIMIT, splitText, TELEGRAM_TEXT_LIMIT } from "./text";

afterEach(() => vi.unstubAllEnvs());

describe("splitText", () => {
  it("keeps every part inside the limit and loses no words", () => {
    const text = "Доброго дня! 👋 ".repeat(700);
    for (const [limit, measure] of [[TELEGRAM_TEXT_LIMIT, undefined], [INSTAGRAM_TEXT_LIMIT, byteLength]] as const) {
      const parts = splitText(text, limit, measure);
      expect(parts.length).toBeGreaterThan(1);
      parts.forEach((p) => expect((measure ?? ((t: string) => t.length))(p)).toBeLessThanOrEqual(limit));
      expect(parts.join(" ").split(/\s+/)).toEqual(text.trim().split(/\s+/));
    }
  });
  it("cuts one very long word without breaking an emoji", () => {
    const parts = splitText("👍".repeat(3000), 4096);
    expect(parts.join("")).toBe("👍".repeat(3000));
    parts.forEach((p) => expect(() => encodeURIComponent(p)).not.toThrow());
  });
  it("returns nothing for empty text", () => expect(splitText("  \n ", 10)).toEqual([]));
});

describe("pickChannel", () => {
  const both = [{ channel: "telegram" as const }, { channel: "instagram" as const }];
  it("answers where the client last wrote", () => {
    expect(pickChannel(undefined, "instagram", both)).toBe("instagram");
    expect(pickChannel(undefined, "web", both)).toBe("web");
    expect(pickChannel(undefined, "email", both)).toBe("web");
  });
  it("lets the manager choose", () => expect(pickChannel("telegram", "instagram", both)).toBe("telegram"));
  it("falls back to a linked account, then to the website", () => {
    expect(pickChannel(undefined, null, both)).toBe("telegram");
    expect(pickChannel(undefined, null, [])).toBe("web");
  });
});

describe("Instagram", () => {
  const sign = (body: string, secret: string) => `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
  it("accepts only a signature made with the app secret over the exact body", () => {
    expect(validInstagramSignature("{}", sign("{}", "s"), "s")).toBe(true);
    expect(validInstagramSignature("{ }", sign("{}", "s"), "s")).toBe(false);
    expect(validInstagramSignature("{}", sign("{}", "other"), "s")).toBe(false);
    expect(validInstagramSignature("{}", null, "s")).toBe(false);
  });
  it("uses the Human Agent tag only for late replies and only after approval", () => {
    const now = Date.parse("2026-12-23T12:00:00Z");
    const late = "2026-12-22T11:00:00Z";
    expect(replyWindowFields(late, now)).toEqual({});
    vi.stubEnv("INSTAGRAM_HUMAN_AGENT", "true");
    expect(replyWindowFields(late, now)).toEqual({ messaging_type: "MESSAGE_TAG", tag: "HUMAN_AGENT" });
    expect(replyWindowFields("2026-12-23T11:00:00Z", now)).toEqual({});
  });
});

describe("statusTextForClient", () => {
  it("announces exactly the three agreed statuses", () => {
    const announced = ["draft", "new", "in_progress", "production", "completed", "archived"].filter((s) => statusTextForClient("abcdef12-0000", s));
    expect(announced).toEqual(["in_progress", "production", "completed"]);
    expect(statusTextForClient("abcdef12-0000", "production")).toContain("ABCDEF12");
  });
});

describe("Telegram messages", () => {
  const base: TelegramMessage = { message_id: 1, chat: { id: 1, type: "private" } };
  it("takes the largest photo and the caption", () => {
    const message = { ...base, caption: "логотип", photo: [{ file_id: "s" }, { file_id: "l", file_size: 9 }] };
    expect(filesOf(message)).toEqual([{ fileId: "l", name: "photo.jpg", type: "image/jpeg", size: 9 }]);
    expect(textOf(message)).toBe("логотип");
  });
  it("describes a shared contact and ignores service messages", () => {
    expect(textOf({ ...base, contact: { phone_number: "+380", first_name: "Оля" } })).toBe("☎️ Оля +380");
    expect(textOf(base)).toBe("");
  });
  it("escapes HTML", () => expect(escapeHtml("<b>&")).toBe("&lt;b&gt;&amp;"));
});

describe("isOwnFile", () => {
  it("allows only our public storage", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
    expect(isOwnFile("https://x.supabase.co/storage/v1/object/public/attachments/a.png")).toBe(true);
    expect(isOwnFile("https://x.supabase.co/rest/v1/leads")).toBe(false);
    expect(isOwnFile("https://x.supabase.co.evil.com/storage/v1/object/public/a")).toBe(false);
    expect(isOwnFile("http://169.254.169.254/latest")).toBe(false);
    expect(isOwnFile("https://x.supabase.co/storage/v1/object/public/../../../../rest/v1/leads")).toBe(false);
  });
});
