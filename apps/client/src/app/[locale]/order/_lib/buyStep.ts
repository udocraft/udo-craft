import type { PrintLayer } from "@udo/shared";

/** What still has to be chosen before the item can go into the order. */
export type BuyStep = { step: "size" } | { step: "printSize"; layer: PrintLayer } | { step: "ready" };

export function nextBuyStep(input: { sizes: unknown; selectedSize: string; layers: PrintLayer[] }): BuyStep {
  if (Array.isArray(input.sizes) && input.sizes.length > 0 && !input.selectedSize) return { step: "size" };
  const layer = input.layers.find((l) => !l.sizeLabel);
  return layer ? { step: "printSize", layer } : { step: "ready" };
}
