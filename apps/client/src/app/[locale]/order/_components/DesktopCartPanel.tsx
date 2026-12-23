"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { findPrintType } from "@udo/shared";
import { formatMoney } from "@/lib/money";
import { usePrintTypes } from "@/lib/use-print-types";
import { cartDesigns } from "@/lib/cart-designs";
import { CartVariants } from "@/components/CartVariants";
import { MockupViewer } from "@/components/MockupViewer";
import { Button } from "@/components/ui/button";
import { Trash2, ShoppingCart, ChevronRight } from "lucide-react";
import type { CartItem } from "./Customizer";

interface DesktopCartPanelProps {
  cart: CartItem[];
  totalCents: number;
  onCheckout: () => void;
  onEdit: (i: number) => void;
  onRemove: (i: number) => void;
  /** When true, panel starts collapsed and shows only a toggle icon */
  collapsible?: boolean;
  /** Hide the panel entirely (e.g. on contact/review steps when collapsible) */
  hidden?: boolean;
}

export function DesktopCartPanel({ cart, totalCents, onCheckout, onEdit, onRemove, collapsible = false, hidden = false }: DesktopCartPanelProps) {
  const t = useTranslations("checkout");
  const tCart = useTranslations("cart");
  const tCol = useTranslations("collections");
  const tE = useTranslations("editor");
  const printTypes = usePrintTypes();
  const printLabel = (layer: { type: string; side: string; sizeLabel?: string }) => [
    tE.has(`qty.methods.${layer.type}`) ? tE(`qty.methods.${layer.type}`) : findPrintType(layer.type, printTypes).label,
    layer.sizeLabel,
    tE.has(`canvas.sides.${layer.side}`) ? tE(`canvas.sides.${layer.side}`) : null,
  ].filter(Boolean).join(" · ");
  const [collapsed, setCollapsed] = useState(collapsible);

  const count = cart.reduce((sum, item) => sum + item.quantity, 0);

  if (hidden) return null;

  // Collapsed: just a floating cart icon button on the right edge
  if (collapsed) {
    return (
      <button
        onClick={() => setCollapsed(false)}
        className="hidden lg:flex fixed top-1/2 -translate-y-1/2 right-0 z-40 flex-col items-center gap-1.5 bg-card border border-border border-r-0 rounded-l-2xl min-h-11 min-w-11 px-2 py-4 shadow-lg hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={tCart("ariaLabel")}
      >
        <ShoppingCart className="size-5 text-primary" />
        {cart.length > 0 && (
          <span className="bg-primary text-primary-foreground text-xs font-semibold rounded-full h-5 min-w-5 px-1 flex items-center justify-center leading-none">
            {count}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="hidden lg:flex fixed top-0 right-0 bottom-0 z-40 w-80 border-l border-border bg-card flex-col shadow-lg">
      <div className="h-14 pl-4 pr-1.5 border-b border-border flex items-center justify-between shrink-0">
        <span className="font-semibold text-sm">{tCart("titleWithCount", { count })}</span>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">{formatMoney(totalCents)}</span>
          {collapsible && (
            <Button variant="ghost" size="icon" onClick={() => setCollapsed(true)} aria-label={tCart("collapse")}>
              <ChevronRight className="text-muted-foreground" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {cart.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-muted-foreground py-12">
            <ShoppingCart className="size-8" aria-hidden="true" />
            <p className="text-sm">{tCart("empty")}</p>
          </div>
        )}
        {cartDesigns(cart).map(({ index: i, lines, quantity, productCents, printCents, totalCents: designCents }) => {
          const item = lines[0];
          return (
          <div key={i} className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="relative bg-card aspect-square">
              <MockupViewer
                images={item.mockupsMap}
                frontUrl={item.mockupDataUrl ?? item.mockupUploadedUrl}
                backUrl={item.mockupBackDataUrl}
                fallbackUrl={item.productImage}
                alt={item.productName}
                size="lg"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-2.5 space-y-1.5">
              <p className="text-sm font-medium">{item.productName}</p>
              <CartVariants lines={lines} />
              {item.layers && item.layers.length > 0 && (
                <div className="space-y-0.5 pt-0.5">
                  {item.layers.map((layer, li) => (
                    <p key={li} className="text-xs text-muted-foreground flex justify-between">
                      <span>{printLabel(layer)}</span>
                      <span>{layer.priceCents != null ? `+${formatMoney(layer.priceCents)}` : "—"}</span>
                    </p>
                  ))}
                </div>
              )}
              <div className="pt-0.5 space-y-0.5 border-t border-border/50">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{t("subtotal")} × {quantity}</span>
                  <span>{formatMoney(productCents)}</span>
                </div>
                {printCents > 0 && (
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{t("printCost")} × {quantity}</span>
                    <span>+{formatMoney(printCents)}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs font-semibold text-primary">
                  <span>{t("total")}</span>
                  <span>{designCents > 0 ? formatMoney(designCents) : tCol("priceOnRequest")}</span>
                </div>
              </div>
              <div className="flex gap-1.5 pt-1">
                <Button variant="outline" className="flex-1" onClick={() => onEdit(i)}>{t("edit")}</Button>
                <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive" onClick={() => onRemove(i)} aria-label={`${t("removeItem")}: ${item.productName}`}>
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
          );
        })}
      </div>
      <div className="shrink-0 space-y-3 border-t border-border p-4">
        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between text-muted-foreground">
            <dt>{t("subtotal")}</dt>
            <dd className="tabular-nums">{formatMoney(cart.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0))}</dd>
          </div>
          {cart.some((item) => item.printCostCents > 0) && (
            <div className="flex justify-between text-muted-foreground">
              <dt>{t("printCost")}</dt>
              <dd className="tabular-nums">{formatMoney(cart.reduce((sum, item) => sum + item.printCostCents * item.quantity, 0))}</dd>
            </div>
          )}
          <div className="flex items-baseline justify-between border-t border-border pt-2">
            <dt className="font-medium">{t("total")}</dt>
            <dd className="text-lg font-semibold tabular-nums">{formatMoney(totalCents)}</dd>
          </div>
        </dl>
        <Button size="lg" className="w-full" onClick={onCheckout} disabled={cart.length === 0}>{t("placeOrder")}</Button>
      </div>
    </div>
  );
}
