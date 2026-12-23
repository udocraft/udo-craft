import type { PrintLayer } from "@udo/shared";

const MAX_STEPS = 50;
/** Changes closer together than this (typing, dragging a slider) are one undo step. */
const MERGE_MS = 400;

/** Undo and redo stacks for the design's layers. */
export class LayerHistory {
  private past: PrintLayer[][] = [];
  private future: PrintLayer[][] = [];
  private lastRecord = -Infinity;

  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }

  /** Call with the layers as they are just before a change. */
  record(current: PrintLayer[], now = Date.now()) {
    const merge = now - this.lastRecord < MERGE_MS && this.past.length > 0;
    this.lastRecord = now;
    this.future = [];
    if (!merge) this.past = [...this.past, current].slice(-MAX_STEPS);
  }

  undo(current: PrintLayer[]): PrintLayer[] | null {
    const previous = this.past.pop();
    if (!previous) return null;
    this.future.push(current);
    this.lastRecord = -Infinity;
    return keepUploads(previous, current);
  }

  redo(current: PrintLayer[]): PrintLayer[] | null {
    const next = this.future.pop();
    if (!next) return null;
    this.past.push(current);
    this.lastRecord = -Infinity;
    return keepUploads(next, current);
  }
}

/** A file may finish uploading after a step was recorded; going back must not lose its address. */
function keepUploads(target: PrintLayer[], current: PrintLayer[]): PrintLayer[] {
  return target.map((layer) => {
    if (layer.uploadedUrl) return layer;
    const uploadedUrl = current.find((l) => l.id === layer.id && l.url === layer.url)?.uploadedUrl;
    return uploadedUrl ? { ...layer, uploadedUrl } : layer;
  });
}
