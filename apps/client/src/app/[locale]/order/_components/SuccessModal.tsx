"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { buttonVariants } from "@udo/ui/components/ui/button-variants";
import { createClient } from "@/lib/supabase/client";
import { Link } from "@/i18n/navigation";
import { CONFETTI_COLORS } from "@/lib/canvas-colors";

/**
 * Shown after an order is placed. Signed-in customers go to their cabinet. Everyone else
 * can create an account through the normal sign-up, which emails a code to prove the
 * address: orders and chats are matched to accounts by email, so an account must never
 * be created for an address its owner has not confirmed.
 */
export function SuccessModal({ email, telegramUrl, onClose }: { email: string; telegramUrl?: string | null; onClose: () => void }) {
  const t = useTranslations("checkout.success");
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }: { data: { user: { id: string } | null } }) => setIsAuthenticated(!!data.user));
  }, []);

  useEffect(() => {
    import("canvas-confetti")
      .then((mod) => {
        const confetti = mod.default;
        const end = Date.now() + 2500;
        const frame = () => {
          confetti({ particleCount: 3, angle: 60, spread: 55, origin: { x: 0 }, colors: CONFETTI_COLORS });
          confetti({ particleCount: 3, angle: 120, spread: 55, origin: { x: 1 }, colors: CONFETTI_COLORS });
          if (Date.now() < end) requestAnimationFrame(frame);
        };
        frame();
      })
      .catch(() => {});
  }, []);

  const query = new URLSearchParams({ returnTo: "/cabinet", ...(email ? { email } : {}) }).toString();

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent showCloseButton={false} maxWidth="md" className="gap-5 p-6">
        <div className="text-center">
          <div className="mb-3 inline-flex size-14 items-center justify-center rounded-full bg-success/10 text-success">
            <CheckCircle className="size-7" aria-hidden="true" />
          </div>
          <DialogTitle className="text-h4 font-semibold">{t("title")}</DialogTitle>
          <DialogDescription className="mt-1">{t("desc")}</DialogDescription>
        </div>

        {telegramUrl && (
          <div className="space-y-3 border-t border-border pt-5">
            <p className="text-sm text-muted-foreground">{t("telegramDesc")}</p>
            <a href={telegramUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", className: "w-full" })}>
              <Send className="size-4" aria-hidden="true" />
              {t("telegram")}
            </a>
          </div>
        )}

        <div className="space-y-3 border-t border-border pt-5">
          {isAuthenticated === null ? (
            <div className="flex h-11 items-center justify-center"><Loader2 className="size-5 animate-spin text-muted-foreground" aria-hidden="true" /></div>
          ) : isAuthenticated ? (
            <Link href="/cabinet" className={buttonVariants({ variant: "primary", className: "w-full" })}>
              {t("loginAccount")}
            </Link>
          ) : (
            <>
              <div>
                <h3 className="text-sm font-semibold">{t("createAccount")}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{t("createAccountDesc")}</p>
              </div>
              <Link href={`/cabinet/register?${query}`} className={buttonVariants({ variant: "primary", className: "w-full" })}>
                {t("create")}
              </Link>
              <Link href={`/cabinet/login?${query}`} className={buttonVariants({ variant: "outline", className: "w-full" })}>
                {t("login")}
              </Link>
            </>
          )}
          <Button variant="ghost" className="w-full text-muted-foreground" onClick={onClose}>{t("skip")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
