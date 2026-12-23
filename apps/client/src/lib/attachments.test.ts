import { afterEach, describe, expect, it, vi } from "vitest";
import { AttachmentError, batches, sortFiles, uploadAttachments } from "./attachments";

const file = (name: string, type = "image/png", mb = 0.1) => {
  const f = new File(["x"], name, { type });
  Object.defineProperty(f, "size", { value: mb * 1024 * 1024 });
  return f;
};
const names = (files: File[]) => files.map((f) => f.name);

afterEach(() => vi.unstubAllGlobals());

describe("sortFiles", () => {
  it("refuses at once what the server would refuse", () => {
    const { accepted, refused } = sortFiles([file("a.png"), file("b.zip", "application/zip"), file("c.pdf", "application/pdf"), file("d.svg", "image/svg+xml"), file("e.png", "image/png", 11)]);
    expect(names(accepted)).toEqual(["a.png", "c.pdf"]);
    expect(names(refused)).toEqual(["b.zip", "d.svg", "e.png"]);
  });
});

describe("batches", () => {
  it("keeps every request small, and few", () => {
    expect(batches([file("1", "image/png", 3), file("2", "image/png", 2), file("3", "image/png", 1), file("4", "image/png", 9)]).map(names)).toEqual([["1"], ["2", "3"], ["4"]]);
    expect(batches(Array.from({ length: 12 }, (_, i) => file(String(i)))).map((b) => b.length)).toEqual([5, 5, 2]);
  });
});

describe("uploadAttachments", () => {
  const ok = (urls: string[]) => ({ ok: true, json: async () => ({ urls }) });

  it("names the file that failed, and uploads only that one again", async () => {
    const big = [file("one.png", "image/png", 3), file("two.png", "image/png", 3)];
    const fetchMock = vi.fn().mockResolvedValueOnce(ok(["u1"])).mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce(ok(["u2"]));
    vi.stubGlobal("fetch", fetchMock);
    const failure = await uploadAttachments(big, "/api/upload").catch((e) => e);
    expect(failure).toBeInstanceOf(AttachmentError);
    expect(failure.fileName).toBe("two.png");
    expect(await uploadAttachments(big, "/api/upload")).toEqual(["u1", "u2"]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
  it("fails when the server stored fewer files than were sent, or the network is down", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(ok(["u1"])));
    await expect(uploadAttachments([file("a"), file("b")], "/api/upload")).rejects.toBeInstanceOf(AttachmentError);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await expect(uploadAttachments([file("c")], "/api/upload")).rejects.toBeInstanceOf(AttachmentError);
  });
  it("reads the answer of the account endpoint", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ results: [{ url: "u" }] }) }));
    expect(await uploadAttachments([file("a")], "/api/cabinet/upload")).toEqual(["u"]);
  });
});
