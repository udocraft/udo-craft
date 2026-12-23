"use client";

import { formatMoney } from "@/lib/money";
import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { AlignCenter, AlignLeft, AlignRight, Bold, Copy, Eraser, Focus, Italic, Loader2, Minus, Pencil, Plus, Trash2 } from "lucide-react";
import { TEXT_FONTS, type PrintLayer, type PrintTypeId } from "@udo/shared";
import { cn } from "@/lib/utils";
import { usePrintTypes } from "@/lib/use-print-types";
import { INK_BLACK } from "@/lib/canvas-colors";
import type { PrintTypePricingRow } from "@/components/LayersPanel";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export type LayerSettingsGroup = "text" | "look" | "print";

export function layerKind(layer: PrintLayer): "text" | "drawing" | "svg" | "image" {
  if (layer.kind === "text") return "text";
  if (layer.kind === "drawing") return "drawing";
  const isSvg = layer.file?.type === "image/svg+xml" || layer.url?.includes(".svg")
    || layer.uploadedUrl?.includes(".svg") || layer.svgFillColor !== undefined;
  return isSvg ? "svg" : "image";
}

/** Background removal works on JPG, PNG and WebP pictures. */
function canRemoveBackground(layer: PrintLayer): boolean {
  const mime = layer.file?.type ?? "";
  if (mime) return ["image/jpeg", "image/png", "image/webp"].includes(mime);
  const ext = (layer.url ?? "").split("?")[0].split(".").pop()?.toLowerCase() ?? "";
  return ["jpg", "jpeg", "png", "webp"].includes(ext);
}

function unitPrice(row: PrintTypePricingRow, quantity: number): number | null {
  const tiers = [...row.qty_tiers].sort((a, b) => b.min_qty - a.min_qty);
  return (tiers.find((tier) => quantity >= tier.min_qty) ?? tiers[tiers.length - 1])?.price_cents ?? null;
}

const chip = "min-h-11 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const chipOn = "border-foreground bg-foreground text-background";
const chipOff = "border-border bg-card text-foreground hover:border-foreground/40";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="space-y-2">
      <p className="text-sm font-medium text-muted-foreground" aria-hidden="true">{label}</p>
      {children}
    </div>
  );
}

function IconToggle({ label, active, onClick, children }: { label: string; active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button" aria-label={label} title={label} aria-pressed={active} onClick={onClick}
      className={cn("flex size-11 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active ? "bg-primary/10 text-primary" : "text-foreground hover:bg-muted")}
    >
      {children}
    </button>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border pl-1.5 pr-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="size-8 cursor-pointer rounded border border-border bg-card p-0.5 outline-none" />
      <span className="text-sm">{label}</span>
    </label>
  );
}

export interface LayerSettingsProps {
  layer: PrintLayer;
  pricing: PrintTypePricingRow[];
  quantity: number;
  onPatch: (patch: Partial<PrintLayer>) => void;
  onTypeChange: (type: PrintTypeId) => void;
  onSizeChange: (sizeLabel: string) => void;
  onRemoveBackground: () => void;
  removingBackground?: boolean;
  onEditDrawing: () => void;
  /** One group at a time behind a switch (phones); otherwise everything is stacked. */
  tabbed?: boolean;
  initialGroup?: LayerSettingsGroup;
}

/** Everything that can be changed on the selected layer. */
export function LayerSettings({
  layer, pricing, quantity, onPatch, onTypeChange, onSizeChange,
  onRemoveBackground, removingBackground, onEditDrawing, tabbed, initialGroup,
}: LayerSettingsProps) {
  const t = useTranslations("editor");
  const printTypes = usePrintTypes();
  const kind = layerKind(layer);
  const groups: LayerSettingsGroup[] = kind === "text" ? ["text", "look", "print"] : ["print", "look"];
  const [group, setGroup] = useState<LayerSettingsGroup>(initialGroup ?? groups[0]);
  const show = (id: LayerSettingsGroup) => groups.includes(id) && (!tabbed || group === id);
  const groupLabel = { text: t("tabs.text"), look: t("layers.style"), print: t("common.print") };

  const sizes = pricing
    .filter((row) => row.print_type === layer.type)
    .sort((a, b) => a.size_min_cm + a.size_max_cm - (b.size_min_cm + b.size_max_cm))
    .slice(0, 5);
  const fontSize = layer.textFontSize ?? 48;
  const align = layer.textAlign ?? "center";
  const opacity = Math.round((layer.opacity ?? 1) * 100);

  return (
    <div className="space-y-5 px-4 pb-5">
      {tabbed && (
        <div role="group" aria-label={t("common.settings")} className="flex rounded-full bg-muted p-0.5">
          {groups.map((id) => (
            <button
              key={id} type="button" aria-pressed={group === id} onClick={() => setGroup(id)}
              className={cn("h-11 min-w-0 flex-1 truncate rounded-full px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                group === id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              {groupLabel[id]}
            </button>
          ))}
        </div>
      )}

      {show("text") && (
        <>
          <Textarea
            aria-label={t("tabs.text")} rows={2} className="min-h-16 resize-none text-base"
            value={layer.textContent ?? ""}
            onChange={(e) => onPatch({ textContent: e.target.value })}
          />
          <div className="flex items-center gap-2">
            <select
              aria-label={t("toolbar.font")}
              value={layer.textFont ?? "Montserrat"}
              onChange={(e) => onPatch({ textFont: e.target.value as PrintLayer["textFont"] })}
              className="h-11 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              style={{ fontFamily: layer.textFont ?? "Montserrat" }}
            >
              {TEXT_FONTS.map((font) => <option key={font.id} value={font.id} style={{ fontFamily: font.id }}>{font.label}</option>)}
            </select>
            <div className="flex shrink-0 items-center rounded-lg border border-border">
              <Button type="button" variant="ghost" size="icon" aria-label={t("canvas.fontSmaller")} disabled={fontSize <= 8} onClick={() => onPatch({ textFontSize: Math.max(8, fontSize - 2) })}>
                <Minus className="size-4" aria-hidden="true" />
              </Button>
              <span className="w-8 text-center text-sm tabular-nums" aria-live="polite">{fontSize}</span>
              <Button type="button" variant="ghost" size="icon" aria-label={t("canvas.fontBigger")} disabled={fontSize >= 200} onClick={() => onPatch({ textFontSize: Math.min(200, fontSize + 2) })}>
                <Plus className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </>
      )}

      {show("look") && (
        <>
          {kind === "text" && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <div className="flex rounded-lg border border-border">
                <IconToggle label={t("toolbar.bold")} active={!!layer.textBold} onClick={() => onPatch({ textBold: !layer.textBold })}><Bold className="size-4" /></IconToggle>
                <IconToggle label={t("toolbar.italic")} active={!!layer.textItalic} onClick={() => onPatch({ textItalic: !layer.textItalic })}><Italic className="size-4" /></IconToggle>
              </div>
              <div className="flex rounded-lg border border-border">
                <IconToggle label={t("toolbar.alignLeft")} active={align === "left"} onClick={() => onPatch({ textAlign: "left" })}><AlignLeft className="size-4" /></IconToggle>
                <IconToggle label={t("toolbar.alignCenter")} active={align === "center"} onClick={() => onPatch({ textAlign: "center" })}><AlignCenter className="size-4" /></IconToggle>
                <IconToggle label={t("toolbar.alignRight")} active={align === "right"} onClick={() => onPatch({ textAlign: "right" })}><AlignRight className="size-4" /></IconToggle>
              </div>
              <ColorField label={t("common.color")} value={layer.textColor ?? INK_BLACK} onChange={(textColor) => onPatch({ textColor })} />
            </div>
          )}
          {kind === "svg" && (
            <div className="flex flex-wrap gap-2">
              <ColorField label={t("toolbar.fill")} value={layer.svgFillColor ?? INK_BLACK} onChange={(svgFillColor) => onPatch({ svgFillColor })} />
              <ColorField label={t("toolbar.stroke")} value={layer.svgStrokeColor ?? INK_BLACK} onChange={(svgStrokeColor) => onPatch({ svgStrokeColor })} />
            </div>
          )}
          {kind === "image" && canRemoveBackground(layer) && (
            <Button type="button" variant="outline" className="w-full" disabled={removingBackground} onClick={onRemoveBackground}>
              {removingBackground ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Eraser className="size-4" aria-hidden="true" />}
              {t("toolbar.removeBg")}
            </Button>
          )}
          {kind === "drawing" && (
            <Button type="button" variant="outline" className="w-full" onClick={onEditDrawing}>
              <Pencil className="size-4" aria-hidden="true" /> {t("toolbar.editDrawing")}
            </Button>
          )}
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <span className="shrink-0 text-muted-foreground">{t("toolbar.opacity")}</span>
            <input type="range" min={0} max={100} value={opacity} onChange={(e) => onPatch({ opacity: Number(e.target.value) / 100 })} className="h-11 min-w-0 flex-1 cursor-pointer accent-primary" />
            <span className="w-11 shrink-0 text-right tabular-nums">{opacity}%</span>
          </label>
        </>
      )}

      {show("print") && (
        <>
          <Field label={t("layers.printType")}>
            <div className="flex flex-wrap gap-2">
              {printTypes.map((type) => (
                <button key={type.id} type="button" aria-pressed={layer.type === type.id}
                  onClick={() => { if (layer.type !== type.id) onTypeChange(type.id as PrintTypeId); }}
                  className={cn(chip, layer.type === type.id ? chipOn : chipOff)}>
                  {type.label}
                </button>
              ))}
            </div>
          </Field>
          {sizes.length > 0 && (
            <Field label={t("layers.printSize")}>
              <div className="grid grid-cols-3 gap-2">
                {sizes.map((row) => {
                  const selected = layer.sizeLabel === row.size_label;
                  const cents = unitPrice(row, quantity);
                  return (
                    <button key={row.id} type="button" aria-pressed={selected} onClick={() => onSizeChange(row.size_label)}
                      className={cn("min-h-14 min-w-0 rounded-lg border px-1 py-1.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", selected ? chipOn : chipOff)}>
                      <span className="block text-sm font-semibold">{row.size_label}</span>
                      {cents ? <span className="block text-xs">{formatMoney(cents)}</span> : null}
                    </button>
                  );
                })}
              </div>
            </Field>
          )}
        </>
      )}
    </div>
  );
}

/** Center, duplicate and delete: shown next to the panel title. */
export function LayerActions({ onCenter, onDuplicate, onDelete }: { onCenter: () => void; onDuplicate: () => void; onDelete: () => void }) {
  const t = useTranslations("editor");
  return (
    <>
      <Button type="button" variant="ghost" size="icon" aria-label={t("toolbar.center")} title={t("toolbar.center")} onClick={onCenter}><Focus className="size-4" /></Button>
      <Button type="button" variant="ghost" size="icon" aria-label={t("toolbar.duplicate")} title={t("toolbar.duplicate")} onClick={onDuplicate}><Copy className="size-4" /></Button>
      <Button type="button" variant="ghost" size="icon" aria-label={t("canvas.deleteLayer")} title={t("canvas.deleteLayer")} className="hover:text-destructive" onClick={onDelete}><Trash2 className="size-4" /></Button>
    </>
  );
}
