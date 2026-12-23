"use client";

import React, { useEffect, useRef } from "react";
import { Check, Layers2, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Material, Product, ProductColorVariant } from "@udo/shared";
import { cn } from "@/lib/utils";
import { inkDisappears, isLightSwatch } from "@/lib/canvas-colors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ONE_SIZE, parseQuantity, setPickQuantity, type VariantPick } from "../_lib/variantPick";
import { QuantityStepper } from "./QuantityStepper";

interface ProductOptionsProps {
  product: Product;
  variants: ProductColorVariant[];
  materials: Material[];
  /** The colour on the canvas. */
  selectedColor: string;
  selectedSize: string;
  quantity: number;
  /** Colours of the text in the design, to warn where it would not be seen. */
  textInks: string[];
  onColor: (name: string) => void;
  onSize: (size: string) => void;
  onQuantity: (quantity: number) => void;
  /** Several sizes and colours of one design. */
  multi: boolean;
  onToggleMulti: () => void;
  pick: VariantPick;
  onPick: (pick: VariantPick) => void;
  onPickColor: (name: string) => void;
  onChangeProduct: () => void;
  readOnly?: boolean;
  /** Goes up when the buy button asks for a size or quantity: that part is scrolled to and focused. */
  sizeRequest: number;
  /** Price breakdown and note. */
  children: React.ReactNode;
}

/** Product, colours, sizes and quantity: one of each by default, or a table of them. */
export function ProductOptions({
  product, variants, materials, selectedColor, selectedSize, quantity, textInks, onColor, onSize, onQuantity,
  multi, onToggleMulti, pick, onPick, onPickColor, onChangeProduct, readOnly, sizeRequest, children,
}: ProductOptionsProps) {
  const t = useTranslations("editor");
  const tCol = useTranslations("collections");
  const sizesRef = useRef<HTMLDivElement>(null);
  const sizes = Array.isArray(product.available_sizes) ? (product.available_sizes as string[]) : [];
  const colors = variants.flatMap((v) => materials.find((m) => m.id === v.material_id) ?? []);
  const textHidden = (hex?: string) => textInks.some((ink) => inkDisappears(ink, hex));
  const hiddenNote = <p role="status" className="mt-1 text-sm text-warning-strong">{t("multi.textHidden")}</p>;
  const askForSize = !multi && sizeRequest > 0 && !selectedSize;
  const canMix = sizes.length > 1 || colors.length > 1;

  useEffect(() => {
    if (sizeRequest === 0) return;
    sizesRef.current?.scrollIntoView?.({ block: "center" });
    sizesRef.current?.querySelector<HTMLElement>("button, input")?.focus({ preventScroll: true });
  }, [sizeRequest]);

  return (
    <div className="space-y-6 px-4 pb-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 pt-1">
          <p className="text-base font-semibold leading-snug">{product.name}</p>
          <p className="text-sm text-muted-foreground">{product.base_price_cents > 0 ? t("common.fromPrice", { price: (product.base_price_cents / 100).toFixed(0) }) : tCol("priceOnRequest")}</p>
        </div>
        <Button type="button" variant="ghost" className="-mr-2 shrink-0 px-3 text-primary" onClick={onChangeProduct}>{t("common.change")}</Button>
      </div>

      {colors.length > 0 && (
        <div role="group" aria-label={t("common.color")}>
          <p className="flex justify-between gap-3 text-sm">
            <span className="font-medium">{t("common.color")}</span>
            <span className="truncate text-muted-foreground">{multi ? t("multi.chosen", { n: pick.colors.length }) : selectedColor}</span>
          </p>
          <div className="-mx-1.5 mt-1 flex flex-wrap">
            {colors.map((material) => {
              const selected = multi ? pick.colors.includes(material.name) : selectedColor === material.name;
              const light = isLightSwatch(material.hex_code);
              return (
                <button
                  key={material.id} type="button" title={material.name} aria-label={material.name} aria-pressed={selected}
                  disabled={readOnly} onClick={() => (multi ? onPickColor : onColor)(material.name)}
                  className="group flex size-11 items-center justify-center rounded-full transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
          {!multi && textHidden(colors.find((m) => m.name === selectedColor)?.hex_code) && hiddenNote}
        </div>
      )}

      {multi ? (
        <div ref={sizesRef} className="space-y-5">
          {pick.colors.map((color) => {
            const material = colors.find((m) => m.name === color);
            const name = colors.length > 0 ? color : t("common.qty");
            return (
              // Typing into a colour also shows the garment in that colour.
              <fieldset key={color} disabled={readOnly} onFocus={() => { if (color !== selectedColor) onColor(color); }}>
                <legend className="mb-2 flex items-center gap-2 text-sm font-medium">
                  {material && <span className="size-3 rounded-full border border-border" style={{ backgroundColor: material.hex_code }} aria-hidden="true" />}
                  {name}
                </legend>
                <div className="grid grid-cols-4 gap-2">
                  {(sizes.length > 0 ? sizes : [ONE_SIZE]).map((size) => {
                    const value = pick.quantities[color]?.[size] ?? 0;
                    return (
                      <label key={size} className="block">
                        {size && <span className="mb-1 block truncate text-center text-xs text-muted-foreground" aria-hidden="true">{size}</span>}
                        <Input
                          type="text" inputMode="numeric" placeholder="0" value={value || ""}
                          aria-label={[name, size, t("common.qty")].filter((part, i, all) => part && all.indexOf(part) === i).join(", ")}
                          onChange={(e) => onPick(setPickQuantity(pick, color, size, parseQuantity(e.target.value)))}
                          className={cn("h-11 px-1 text-center font-medium tabular-nums", value > 0 && "border-foreground")}
                        />
                      </label>
                    );
                  })}
                </div>
                {textHidden(material?.hex_code) && hiddenNote}
              </fieldset>
            );
          })}
        </div>
      ) : (
        <>
          {sizes.length > 0 && (
            <div ref={sizesRef} role="group" aria-label={t("common.size")} className={cn("-mx-2 rounded-xl p-2", askForSize && "ring-2 ring-inset ring-primary")}>
              <p className="text-sm font-medium">{t(askForSize ? "buy.chooseSize" : "common.size")}</p>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {sizes.map((size) => (
                  <button
                    key={size} type="button" aria-pressed={selectedSize === size} disabled={readOnly} onClick={() => onSize(size)}
                    className={cn("h-11 min-w-0 truncate rounded-lg border px-1 text-sm font-medium transition-[color,background-color,border-color,transform] duration-fast active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selectedSize === size ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground/40 hover:bg-muted/50")}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium">{t("common.qty")}</p>
            <QuantityStepper value={quantity} onChange={onQuantity} disabled={readOnly} />
          </div>
        </>
      )}

      {canMix && !readOnly && (
        <Button type="button" variant="outline" className="h-auto min-h-11 w-full whitespace-normal py-2" onClick={onToggleMulti}>
          {multi ? <Square className="size-4" aria-hidden="true" /> : <Layers2 className="size-4" aria-hidden="true" />}
          {t(multi ? "multi.off" : "multi.on")}
        </Button>
      )}

      {children}
    </div>
  );
}
