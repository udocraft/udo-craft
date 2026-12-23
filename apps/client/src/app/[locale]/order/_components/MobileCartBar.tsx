"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, ChevronUp, ShoppingCart, Trash2, X } from "lucide-react";
import { CartVariants } from "@/components/CartVariants";
import { MockupViewer } from "@/components/MockupViewer";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cartDesigns } from "@/lib/cart-designs";
import { formatMoney } from "@/lib/money";
import type { CartItem } from "./Customizer";

export function MobileCartBar({ cart, totalCents, onCheckout, onRemove, onEdit, hidden }: {
  hidden?: boolean;
  cart: CartItem[];
  totalCents: number;
  onCheckout: () => void;
  onRemove: (i: number) => void;
  onEdit?: (i: number) => void;
}) {
  const t = useTranslations("checkout");
  const tCart = useTranslations("cart");
  const tCol = useTranslations("collections");
  const tE = useTranslations("editor");
  const [open, setOpen] = useState(false);
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  if (hidden || cart.length === 0) return null;

  const total = totalCents > 0 ? formatMoney(totalCents) : tCol("priceOnRequest");

  return (
    <>
      <div data-sticky-bar className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <Button size="lg" className="w-full gap-3 px-5" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
          <ShoppingCart className="size-5" aria-hidden="true" />
          <span className="flex-1 text-left">{tCart("titleWithCount", { count })}</span>
          <span className="tabular-nums">{total}</span>
          <ChevronUp className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" showCloseButton={false} className="max-h-[85dvh] gap-0 rounded-t-2xl p-0 lg:hidden">
          <div className="flex shrink-0 items-center justify-between gap-3 py-2 pl-5 pr-2">
            <SheetTitle className="font-semibold">{tCart("titleWithCount", { count })}</SheetTitle>
            <Button variant="ghost" size="icon" aria-label={tE("common.close")} onClick={() => setOpen(false)}>
              <X aria-hidden="true" />
            </Button>
          </div>
          <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto overscroll-contain px-5">
            {cartDesigns(cart).map(({ index: i, lines, totalCents: designCents }) => {
              const item = lines[0];
              return (
                <li key={i} className="flex gap-3 py-4">
                  <div className="size-16 shrink-0 overflow-hidden rounded-xl border border-border bg-muted">
                    <MockupViewer images={item.mockupsMap} frontUrl={item.mockupDataUrl ?? item.mockupUploadedUrl} backUrl={item.mockupBackDataUrl} fallbackUrl={item.productImage} alt={item.productName} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium">{item.productName}</p>
                      <p className="shrink-0 font-semibold tabular-nums">{designCents > 0 ? formatMoney(designCents) : tCol("priceOnRequest")}</p>
                    </div>
                    <CartVariants lines={lines} className="mt-0.5" />
                    <div className="mt-2 flex items-center gap-1">
                      {onEdit && <Button variant="outline" onClick={() => { setOpen(false); onEdit(i); }}>{t("edit")}</Button>}
                      <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive" aria-label={`${t("removeItem")}: ${item.productName}`} onClick={() => onRemove(i)}>
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="shrink-0 space-y-3 border-t border-border px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex items-baseline justify-between">
              <span className="font-medium">{t("total")}</span>
              <span className="text-lg font-semibold tabular-nums">{total}</span>
            </div>
            <Button size="lg" className="w-full" onClick={() => { setOpen(false); onCheckout(); }}>
              {t("placeOrder")} <ArrowRight aria-hidden="true" />
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
