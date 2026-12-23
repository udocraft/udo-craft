"use client";

import React, { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { DEFAULT_DISCOUNT_GRID, findPrintType, printLayerUnitCents, type PrintLayer } from "@udo/shared";
import type { PrintTypePricingRow } from "@/components/LayersPanel";
import { Textarea } from "@/components/ui/textarea";
import { usePrintTypes } from "@/lib/use-print-types";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

/** A row that opens on tap. */
function Disclosure({ title, value, initialOpen = false, children }: { title: string; value?: string; initialOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(initialOpen);
  const id = useId();
  return (
    <div className="border-t border-border">
      <button
        type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}
        className="flex min-h-12 w-full items-center gap-3 rounded-lg text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex-1">{title}</span>
        {value && !open && <span className="max-w-32 truncate font-normal text-muted-foreground">{value}</span>}
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-fast motion-reduce:transition-none", open && "rotate-180")} aria-hidden="true" />
      </button>
      <div id={id} hidden={!open} className="pb-4">{children}</div>
    </div>
  );
}

function Price({ now, before }: { now: number; before: number }) {
  return (
    <span className="shrink-0 tabular-nums">
      {before > now && <s className="mr-2 text-muted-foreground">{formatMoney(before)}</s>}
      {formatMoney(now)}
    </span>
  );
}

interface PriceDetailsProps {
  basePriceCents: number;
  discountGrid?: { qty: number; discount_pct: number }[];
  discountPct: number;
  /** Units of the whole design. */
  quantity: number;
  layers: PrintLayer[];
  pricing: PrintTypePricingRow[];
  itemNote: string;
  setItemNote: (note: string) => void;
  readOnly?: boolean;
}

/** What the price is made of, the volume discounts, and the note for this design. */
export function PriceDetails({ basePriceCents, discountGrid, discountPct, quantity, layers, pricing, itemNote, setItemNote, readOnly }: PriceDetailsProps) {
  const t = useTranslations("editor");
  const tCol = useTranslations("collections");
  const printTypes = usePrintTypes();
  const tier = Math.max(1, quantity);
  const garment = Math.round(basePriceCents * (1 - discountPct / 100));
  const prints = layers.filter((l) => !l.isComboChild).map((layer) => ({
    layer,
    label: t.has(`qty.methods.${layer.type}`) ? t(`qty.methods.${layer.type}`) : findPrintType(layer.type, printTypes).label,
    now: printLayerUnitCents(layer, tier, pricing),
    before: printLayerUnitCents(layer, 1, pricing),
  }));
  const unit = garment + prints.reduce((sum, p) => sum + p.now, 0);
  const saved = (basePriceCents + prints.reduce((sum, p) => sum + p.before, 0) - unit) * quantity;
  const tiers = [...(discountGrid?.length ? discountGrid : DEFAULT_DISCOUNT_GRID)].sort((a, b) => a.qty - b.qty);

  return (
    <div className="border-b border-border">
      <Disclosure title={t("qty.details")} value={unit > 0 ? `${formatMoney(unit)}${t("common.perUnit")}` : tCol("priceOnRequest")}>
        <ul className="space-y-2 text-sm">
          <li className="flex justify-between gap-3"><span>{t("qty.product")}</span>{basePriceCents > 0 ? <Price now={garment} before={basePriceCents} /> : <span>{tCol("priceOnRequest")}</span>}</li>
          {prints.map(({ layer, label, now, before }) => (
            <li key={layer.id} className="flex justify-between gap-3">
              <span className="min-w-0">{label}{layer.sizeLabel && <span className="text-muted-foreground"> · {layer.sizeLabel}</span>}</span>
              {layer.sizeLabel ? <Price now={now} before={before} /> : <span className="text-warning-strong">{t("qty.chooseSize")}</span>}
            </li>
          ))}
          {unit > 0 && quantity > 0 && (
            <li className="flex justify-between gap-3 border-t border-border pt-2 font-medium">
              <span>{t("qty.totalLine", { qty: quantity, price: (unit / 100).toFixed(0) })}</span><span className="shrink-0 tabular-nums">{formatMoney(unit * quantity)}</span>
            </li>
          )}
          {saved > 0 && <li className="flex justify-between gap-3 text-success"><span>{t("qty.savings")}</span><span className="shrink-0 tabular-nums">−{formatMoney(saved)}</span></li>}
        </ul>
        <p className="mt-4 text-xs font-medium text-muted-foreground">{t("qty.tiers")}</p>
        <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {tiers.map((row) => (
            <li key={row.qty} className={cn("tabular-nums", row.discount_pct === discountPct && discountPct > 0 ? "font-semibold" : "text-muted-foreground")}>
              {t("qty.fromQty", { n: row.qty })} −{row.discount_pct}%
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-muted-foreground">{t("qty.noteText")}</p>
      </Disclosure>
      <Disclosure title={t("qty.itemNote")} value={itemNote} initialOpen={itemNote.length > 0}>
        <Textarea value={itemNote} onChange={(e) => setItemNote(e.target.value)} disabled={readOnly} aria-label={t("qty.itemNote")} placeholder={t("qty.notePlaceholder")} rows={3} />
      </Disclosure>
    </div>
  );
}
