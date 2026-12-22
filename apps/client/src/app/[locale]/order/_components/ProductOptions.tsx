"use client";

import React, { useEffect, useRef } from "react";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Material, Product, ProductColorVariant } from "@udo/shared";
import { cn } from "@/lib/utils";
import { garmentImageUrl } from "@/lib/garment-image";
import { isLightSwatch } from "@/lib/canvas-colors";
import { Button } from "@/components/ui/button";

interface ProductOptionsProps {
  product: Product;
  thumbnail: string;
  variants: ProductColorVariant[];
  materials: Material[];
  selectedVariantId?: string;
  selectedColor: string;
  selectedSize: string;
  onColor: (name: string, variant: ProductColorVariant) => void;
  onSize: (size: string) => void;
  onChangeProduct: () => void;
  readOnly?: boolean;
  /** Goes up when the buy button asks for a size: the sizes are scrolled to and focused. */
  sizeRequest: number;
  /** Quantity, price breakdown and note. */
  children: React.ReactNode;
}

/** Product, colour, size and quantity. */
export function ProductOptions({
  product, thumbnail, variants, materials, selectedVariantId, selectedColor, selectedSize,
  onColor, onSize, onChangeProduct, readOnly, sizeRequest, children,
}: ProductOptionsProps) {
  const t = useTranslations("editor");
  const sizesRef = useRef<HTMLDivElement>(null);
  const sizes = Array.isArray(product.available_sizes) ? (product.available_sizes as string[]) : [];
  const askForSize = sizeRequest > 0 && !selectedSize;

  useEffect(() => {
    if (sizeRequest === 0) return;
    sizesRef.current?.scrollIntoView?.({ block: "center" });
    sizesRef.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
  }, [sizeRequest]);

  return (
    <div className="space-y-5 px-4 pb-4">
      <div className="flex items-center gap-3">
        {thumbnail && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={garmentImageUrl(thumbnail, 128)} alt="" className="size-14 shrink-0 rounded-lg border border-border bg-muted object-cover" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{product.name}</p>
          <p className="text-sm text-muted-foreground">{t("common.fromPrice", { price: (product.base_price_cents / 100).toFixed(0) })}</p>
        </div>
        <Button type="button" variant="ghost" className="shrink-0 px-3 text-primary" onClick={onChangeProduct}>{t("common.change")}</Button>
      </div>

      {variants.length > 0 && (
        <div role="group" aria-label={t("common.color")}>
          <p className="text-sm"><span className="text-muted-foreground">{t("common.color")}</span>{selectedColor && <span className="ml-2 font-medium">{selectedColor}</span>}</p>
          <div className="-ml-1.5 mt-1 flex flex-wrap">
            {variants.map((variant) => {
              const material = materials.find((m) => m.id === variant.material_id);
              if (!material) return null;
              const selected = selectedVariantId === variant.id;
              const light = isLightSwatch(material.hex_code);
              return (
                <button
                  key={variant.id} type="button" title={material.name} aria-label={material.name} aria-pressed={selected}
                  disabled={readOnly} onClick={() => onColor(material.name, variant)}
                  className="group flex size-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    className={cn("flex size-8 items-center justify-center rounded-full transition-shadow", light && "border border-border",
                      selected ? "ring-2 ring-primary ring-offset-2" : "group-hover:ring-2 group-hover:ring-border group-hover:ring-offset-2")}
                    style={{ backgroundColor: material.hex_code }}
                  >
                    {selected && <Check className={cn("size-4", light ? "text-foreground" : "text-primary-foreground")} aria-hidden="true" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {sizes.length > 0 && (
        <div ref={sizesRef} role="group" aria-label={t("common.size")} className={cn("-mx-2 rounded-lg p-2", askForSize && "ring-2 ring-inset ring-primary")}>
          <p className="text-sm text-muted-foreground">{t(askForSize ? "buy.chooseSize" : "common.size")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {sizes.map((size) => (
              <button
                key={size} type="button" aria-pressed={selectedSize === size} disabled={readOnly} onClick={() => onSize(size)}
                className={cn("h-11 min-w-12 rounded-lg border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selectedSize === size ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground/40 hover:bg-muted/50")}
              >
                {size}
              </button>
            ))}
          </div>
        </div>
      )}

      {children}
    </div>
  );
}
