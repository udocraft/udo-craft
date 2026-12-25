"use client";

import React from "react";
import { Check, Layers2, Square } from "lucide-react";
import { ONE_SIZE, parseQuantity, setPickQuantity, type Material, type ProductColorVariant, type VariantPick } from "@udo/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface VariantOptionsProps {
  sizes: string[];
  variants: ProductColorVariant[];
  materials: Material[];
  /** The colour on the canvas. */
  selectedColor: string;
  selectedSize: string;
  onColor: (name: string) => void;
  onSize: (size: string) => void;
  /** Several sizes and colours of one design, with a quantity for each. */
  multi: boolean;
  onToggleMulti: () => void;
  pick: VariantPick;
  onPick: (pick: VariantPick) => void;
  onPickColor: (name: string) => void;
}

const isLight = (hex: string) => {
  const h = hex.replace("#", "");
  if (h.length !== 6) return false;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 200;
};

/**
 * Colours and sizes of the product: one of each, or a table of sizes × colours with a quantity per cell.
 * Same behaviour as the storefront's ProductOptions (apps/client/.../order/_components/ProductOptions.tsx).
 */
export function VariantOptions({
  sizes, variants, materials, selectedColor, selectedSize, onColor, onSize, multi, onToggleMulti, pick, onPick, onPickColor,
}: VariantOptionsProps) {
  const colors = variants.flatMap((v) => materials.find((m) => m.id === v.material_id) ?? []);
  const canMix = sizes.length > 1 || colors.length > 1;
  if (colors.length === 0 && sizes.length === 0) return null;

  return (
    <div className="space-y-4 pb-3 mb-3 border-b border-border">
      {colors.length > 0 && (
        <div role="group" aria-label="Колір">
          <p className="flex justify-between gap-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            <span>Колір</span>
            <span className="truncate normal-case tracking-normal font-normal">{multi ? `Обрано: ${pick.colors.length}` : selectedColor}</span>
          </p>
          <div className="-mx-1.5 mt-1 flex flex-wrap">
            {colors.map((material) => {
              const selected = multi ? pick.colors.includes(material.name) : selectedColor === material.name;
              const light = isLight(material.hex_code);
              return (
                <button
                  key={material.id} type="button" title={material.name} aria-label={material.name} aria-pressed={selected}
                  onClick={() => (multi ? onPickColor : onColor)(material.name)}
                  className="group flex size-11 cursor-pointer items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    className={cn("flex size-8 items-center justify-center rounded-full transition-shadow", light && "border border-border",
                      selected ? "ring-2 ring-primary ring-offset-2" : "group-hover:ring-2 group-hover:ring-border group-hover:ring-offset-2")}
                    style={{ backgroundColor: material.hex_code }}
                  >
                    {selected && <Check className={cn("size-4", light ? "text-foreground" : "text-white")} aria-hidden="true" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {multi ? (
        <div className="space-y-4">
          {pick.colors.map((color) => {
            const material = colors.find((m) => m.name === color);
            const name = colors.length > 0 ? color : "Кількість";
            return (
              // Typing into a colour also shows the garment in that colour.
              <fieldset key={color} onFocus={() => { if (color !== selectedColor) onColor(color); }}>
                <legend className="mb-1.5 flex items-center gap-2 text-sm font-medium">
                  {material && <span className="size-3 rounded-full border border-border" style={{ backgroundColor: material.hex_code }} aria-hidden="true" />}
                  {name}
                </legend>
                <div className="grid grid-cols-4 gap-1.5">
                  {(sizes.length > 0 ? sizes : [ONE_SIZE]).map((size) => {
                    const value = pick.quantities[color]?.[size] ?? 0;
                    return (
                      <label key={size} className="block">
                        {size && <span className="mb-0.5 block truncate text-center text-xs text-muted-foreground" aria-hidden="true">{size}</span>}
                        <Input
                          type="text" inputMode="numeric" placeholder="0" value={value || ""}
                          aria-label={[name, size, "кількість"].filter(Boolean).join(", ")}
                          onChange={(e) => onPick(setPickQuantity(pick, color, size, parseQuantity(e.target.value)))}
                          className={cn("h-11 px-1 text-center font-medium tabular-nums", value > 0 && "border-foreground")}
                        />
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>
      ) : sizes.length > 0 && (
        <div role="group" aria-label="Розмір">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Розмір</p>
          <div className="mt-1.5 grid grid-cols-4 gap-1.5">
            {sizes.map((size) => (
              <button
                key={size} type="button" aria-pressed={selectedSize === size} onClick={() => onSize(size)}
                className={cn("h-11 min-w-0 cursor-pointer truncate rounded-lg border px-1 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selectedSize === size ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground/40 hover:bg-muted/50")}
              >
                {size}
              </button>
            ))}
          </div>
        </div>
      )}

      {canMix && (
        <Button type="button" variant="outline" className="h-auto min-h-11 w-full whitespace-normal py-2" onClick={onToggleMulti}>
          {multi ? <Square className="size-4" aria-hidden="true" /> : <Layers2 className="size-4" aria-hidden="true" />}
          {multi ? "Один розмір і колір" : "Кілька розмірів і кольорів"}
        </Button>
      )}
    </div>
  );
}
