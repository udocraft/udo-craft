import { describe, expect, it } from "vitest";
import type { PrintLayer } from "@udo/shared";
import { LayerHistory } from "./layerHistory";

const layer = (id: string, extra: Partial<PrintLayer> = {}) => ({ id, url: `blob:${id}`, type: "dtf", side: "front", ...extra }) as PrintLayer;

describe("LayerHistory", () => {
  it("goes back and forward through separate changes", () => {
    const h = new LayerHistory();
    const a: PrintLayer[] = [], b = [layer("1")], c = [layer("1"), layer("2")];
    h.record(a, 0);
    h.record(b, 1000);
    expect(h.undo(c)).toEqual(b);
    expect(h.undo(b)).toEqual(a);
    expect(h.undo(a)).toBeNull();
    expect(h.redo(a)).toEqual(b);
    expect(h.redo(b)).toEqual(c);
    expect(h.canRedo).toBe(false);
  });

  it("treats a burst of changes as one step", () => {
    const h = new LayerHistory();
    const start = [layer("1", { opacity: 1 })];
    h.record(start, 0);
    for (let i = 1; i <= 20; i++) h.record([layer("1", { opacity: 1 - i / 100 })], i * 50);
    expect(h.undo([layer("1", { opacity: 0.8 })])).toEqual(start);
    expect(h.canUndo).toBe(false);
  });

  it("drops the redo steps after a new change", () => {
    const h = new LayerHistory();
    h.record([], 0);
    h.undo([layer("1")]);
    h.record([], 1000);
    expect(h.canRedo).toBe(false);
  });

  it("keeps the uploaded address of a file that finished uploading later", () => {
    const h = new LayerHistory();
    h.record([layer("1")], 0);
    const restored = h.undo([layer("1", { uploadedUrl: "https://files/1.png", opacity: 0.5 })]);
    expect(restored?.[0].uploadedUrl).toBe("https://files/1.png");
    expect(restored?.[0].opacity).toBeUndefined();
  });

  it("does not reuse the address when the picture itself changed", () => {
    const h = new LayerHistory();
    h.record([layer("1")], 0);
    expect(h.undo([layer("1", { url: "blob:new", uploadedUrl: "https://files/new.png" })])?.[0].uploadedUrl).toBeUndefined();
  });

  it("keeps at most 50 steps", () => {
    const h = new LayerHistory();
    for (let i = 0; i < 60; i++) h.record([layer(String(i))], i * 1000);
    let steps = 0;
    while (h.undo([])) steps++;
    expect(steps).toBe(50);
  });
});
