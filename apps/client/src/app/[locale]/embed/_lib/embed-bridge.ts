"use client";

/**
 * postMessage contract between the customiser iframe (this app) and the host
 * page that embeds it (our Wix Stores product page, Velo page code).
 *
 * The host must validate `event.origin` against its own origin and `data.source`
 * before acting on a message.
 */

export const EMBED_SOURCE = "udo-craft/customizer" as const;

export interface EmbedDesign {
  v: 1;
  productId: string;
  productSlug: string;
  productName: string;
  size: string;
  color: string;
  quantity: number;
  itemNote?: string;
  /** Garment price for one unit, in cents. */
  unitCents: number;
  /** Print price for one unit, in cents. */
  printCents: number;
  /** (unitCents + printCents) * quantity, in cents. */
  totalCents: number;
  printSides: {
    side: string;
    kind: string;
    sizeLabel?: string;
    priceCents?: number;
    /** Uploaded print file (PNG/SVG) that the operator prints. */
    url?: string;
  }[];
  /** Uploaded front mockup, shown to the operator and in the cart. */
  mockupUrl?: string;
  createdAt: string;
}

export type EmbedMessage =
  | { source: typeof EMBED_SOURCE; type: "ready"; product: { id: string; slug: string; name: string } }
  | { source: typeof EMBED_SOURCE; type: "add-to-cart"; design: EmbedDesign }
  | { source: typeof EMBED_SOURCE; type: "close" }
  | { source: typeof EMBED_SOURCE; type: "error"; message: string };

/** The host passes its own origin as `?origin=`, so we never broadcast to `*` needlessly. */
export function parseParentOrigin(value: string | null | undefined): string {
  if (!value) return "*";
  try {
    return new URL(value).origin;
  } catch {
    return "*";
  }
}

export function postToParent(message: EmbedMessage, origin: string) {
  if (typeof window === "undefined" || window.parent === window) return;
  window.parent.postMessage(message, origin);
}
