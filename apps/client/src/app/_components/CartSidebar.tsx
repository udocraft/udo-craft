"use client";

import { Link } from "@/i18n/navigation";
import { ShoppingBag, ArrowRight } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { cartDesigns } from "@/lib/cart-designs";
import { CartVariants } from "@/components/CartVariants";
import { MockupViewer } from "@/components/MockupViewer";
import type { CartItem } from "@/hooks/useCart";
import { useTranslations } from "next-intl";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@udo/ui";
import { useOpenAfterMount } from "@/hooks/useOpenAfterMount";

interface CartSidebarProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  cartCount: number;
  totalCents: number;
  startCheckout: () => void;
}

export function CartSidebar({ open, onClose, cart, cartCount, totalCents, startCheckout }: CartSidebarProps) {
  const t = useTranslations("cart");
  const tCheckout = useTranslations("checkout");
  const tCol = useTranslations("collections");
  const shown = useOpenAfterMount(open);

  return (
    <Sheet open={shown} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <SheetContent side="right" className="gap-0 border-l border-border p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <SheetHeader className="border-b border-border px-5 py-5 pr-14">
          <SheetTitle className="text-base font-semibold tracking-tight">
            {cartCount > 0 ? t("titleWithCount", { count: cartCount }) : t("title")}
          </SheetTitle>
          <SheetDescription className="sr-only">{t("ariaLabel")}</SheetDescription>
        </SheetHeader>

        {cartCount === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <ShoppingBag className="size-6" />
            </div>
            <p className="text-sm font-medium text-foreground">{t("empty")}</p>
            <p className="max-w-[240px] text-sm leading-relaxed text-muted-foreground">{t("emptyDesc")}</p>
            <Button asChild variant="primary" className="mt-2">
              <Link href="/order" onClick={onClose}>
                {t("toCatalog")} <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {cartDesigns(cart).map(({ index: i, lines, totalCents: lineCents }) => {
                const item = lines[0];
                return (
                  <div key={`${item.productName}-${i}`} className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card p-3">
                    <div className="size-14 shrink-0 overflow-hidden rounded-xl border border-border/70 bg-muted">
                      <MockupViewer
                        images={item.mockupsMap}
                        frontUrl={item.mockupDataUrl ?? item.mockupUploadedUrl}
                        backUrl={item.mockupBackDataUrl}
                        fallbackUrl={item.productImage}
                        alt={item.productName}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{item.productName}</p>
                      <CartVariants lines={lines} className="mt-1" />
                    </div>
                    <p className="shrink-0 text-sm font-semibold tabular-nums text-foreground">{lineCents > 0 ? formatMoney(lineCents) : tCol("priceOnRequest")}</p>
                  </div>
                );
              })}
            </div>
            <div className="space-y-4 border-t border-border bg-background p-5 pb-[max(20px,env(safe-area-inset-bottom))]">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{t("total")}</span>
                <span className="text-lg font-semibold tracking-tight text-foreground">{totalCents > 0 ? formatMoney(totalCents) : tCol("priceOnRequest")}</span>
              </div>
              <Button asChild variant="primary" size="lg" className="w-full">
                <Link href="/order" onClick={() => { startCheckout(); onClose(); }}>
                  {tCheckout("orderTitle")} <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="w-full">
                <Link href="/cart" onClick={onClose}>{t("viewCart")}</Link>
              </Button>
              <p className="text-center text-xs text-muted-foreground">{tCheckout("finalPriceNote")}</p>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
