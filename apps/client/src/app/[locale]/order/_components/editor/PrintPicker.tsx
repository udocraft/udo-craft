"use client";

import React from "react";
import { useLocale, useTranslations } from "next-intl";
import type { PrintLayer, PrintTypeId } from "@udo/shared";
import type { PrintTypePricingRow } from "@/components/LayersPanel";
import { Button } from "@/components/ui/button";
import { localizedDescription, usePrintTypes } from "@/lib/use-print-types";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { printSizeText, sizesForType, sizeUnitCents } from "../../_lib/printSize";

const option = "border transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const optionOn = "border-primary bg-primary/5 ring-1 ring-primary";
const optionOff = "border-border bg-card hover:border-foreground/40";

/** A garment about 52 cm wide with the print drawn on it to scale. */
function SizeFigure({ cm }: { cm: number }) {
  const side = Math.max(3, Math.min(29, (cm * 30) / 52));
  return (
    <svg viewBox="0 0 60 56" className="mx-auto h-12 w-auto" aria-hidden="true">
      <path d="M22 5c2 4 14 4 16 0l8 3 10 12-8 6-3-3v29H15V23l-3 3-8-6L14 8z" className="fill-muted stroke-muted-foreground/50" strokeWidth="1.2" strokeLinejoin="round" />
      <rect x={30 - side / 2} y={31 - side / 2} width={side} height={side} rx="1.5" className="fill-primary/80" />
    </svg>
  );
}

function Sample({ src, alt }: { src: string; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" className="aspect-[4/3] w-full rounded-lg bg-muted object-cover" />;
}

interface PrintPickerProps {
  layer: PrintLayer;
  pricing: PrintTypePricingRow[];
  pricingFailed: boolean;
  onRetryPricing: () => void;
  quantity: number;
  onTypeChange: (type: PrintTypeId) => void;
  onSizeChange: (sizeLabel: string) => void;
}

/** How the design is printed and how big: what each choice means, what it looks like and what it costs. */
export function PrintPicker({ layer, pricing, pricingFailed, onRetryPricing, quantity, onTypeChange, onSizeChange }: PrintPickerProps) {
  const t = useTranslations("editor");
  const locale = useLocale();
  // A type without prices cannot be ordered, so it is not offered.
  const types = usePrintTypes()
    .map((type) => ({ ...type, sizes: sizesForType(type.id, pricing) }))
    .filter((type) => type.sizes.length > 0);
  const sizes = sizesForType(layer.type, pricing);
  const chosen = sizes.find((row) => row.size_label === layer.sizeLabel);
  const chosenText = chosen && localizedDescription(chosen.description, chosen.description_en, locale);

  if (pricing.length === 0) {
    return pricingFailed
      ? <Button type="button" variant="outline" className="w-full" onClick={onRetryPricing}>{t("common.retry")}</Button>
      : <div className="h-40 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" role="status" aria-label={t("layers.printType")} />;
  }

  return (
    <>
      <div role="group" aria-label={t("layers.printType")} className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground" aria-hidden="true">{t("layers.printType")}</p>
        {types.map((type) => {
          const selected = layer.type === type.id;
          const from = Math.min(...type.sizes.map((row) => sizeUnitCents(row, quantity) ?? Infinity));
          return (
            <button
              key={type.id} type="button" aria-pressed={selected}
              onClick={() => { if (!selected) onTypeChange(type.id); }}
              className={cn("block w-full rounded-xl p-3 text-left", option, selected ? optionOn : optionOff)}
            >
              <span className="flex items-center gap-3">
                {type.image_url && !selected && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={type.image_url} alt="" loading="lazy" className="size-12 shrink-0 rounded-lg bg-muted object-cover" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-semibold">{type.label}</span>
                    {Number.isFinite(from) && <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{t("common.fromPrice", { price: Math.round(from / 100) })}</span>}
                  </span>
                  {type.desc && <span className={cn("mt-0.5 block text-sm text-muted-foreground", !selected && "line-clamp-1")}>{type.desc}</span>}
                </span>
              </span>
              {type.image_url && (
                <span className={cn("grid transition-[grid-template-rows] duration-slow ease-out motion-reduce:transition-none", selected ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                  <span className="block overflow-hidden"><span className="block pt-3"><Sample src={type.image_url} alt={type.label} /></span></span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      {sizes.length > 0 && (
        <div role="group" aria-label={t("layers.printSize")} className="space-y-2">
          <div aria-hidden="true">
            <p className="text-sm font-medium text-muted-foreground">{t("layers.printSize")}</p>
            <p className="text-xs text-muted-foreground">{t("layers.printSizeHint")}</p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {sizes.map((row) => {
              const selected = row === chosen;
              const cents = sizeUnitCents(row, quantity);
              const { title, range } = printSizeText(row, locale);
              return (
                <button
                  key={row.id} type="button" aria-pressed={selected} onClick={() => onSizeChange(row.size_label)}
                  className={cn("min-w-0 rounded-xl px-1 pb-2 pt-2.5 text-center", option, selected ? optionOn : optionOff)}
                >
                  <SizeFigure cm={(row.size_min_cm + row.size_max_cm) / 2} />
                  <span className="mt-1.5 block truncate text-sm font-semibold">{title}</span>
                  {range && <span className="block text-xs text-muted-foreground">{range}</span>}
                  {cents ? <span className="block text-xs tabular-nums text-muted-foreground">{formatMoney(cents)}</span> : null}
                </button>
              );
            })}
          </div>
          {chosen && (chosenText || chosen.image_url) && (
            <div className="space-y-2 pt-1">
              {chosenText && <p className="text-sm text-muted-foreground">{chosenText}</p>}
              {chosen.image_url && <Sample src={chosen.image_url} alt={printSizeText(chosen, locale).title} />}
            </div>
          )}
        </div>
      )}
    </>
  );
}
