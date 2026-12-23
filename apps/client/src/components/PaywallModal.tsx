"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { X, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AuthModal } from "@/components/AuthModal";
import { sound } from "@/lib/sound";

// PaywallModal = AI-specific gate that shows a "choice" screen first,
// then delegates to AuthModal for the actual login/register flow.

interface PaywallModalProps {
  open: boolean;
  onClose: () => void;
  onAuthSuccess?: () => void;
}

export function PaywallModal({ open, onClose, onAuthSuccess }: PaywallModalProps) {
  const t = useTranslations("editor");
  const [authScreen, setAuthScreen] = useState<"login" | "register" | null>(null);

  // Back to the choice screen for the next opening.
  useEffect(() => {
    if (!open) setAuthScreen(null);
  }, [open]);

  const pick = (screen: "login" | "register") => {
    sound.button();
    setAuthScreen(screen);
  };

  return (
    <>
      <Dialog
        open={open && authScreen === null}
        onOpenChange={(isOpen) => {
          if (isOpen) return;
          sound.close();
          onClose();
        }}
      >
        {/* Handing over to AuthModal: leave focus to the dialog that is opening. */}
        <DialogContent showCloseButton={false} maxWidth="md" className="gap-5 p-6" finalFocus={() => authScreen === null}>
          <DialogClose
            render={<Button variant="ghost" size="icon" className="absolute right-2 top-2 text-muted-foreground" aria-label={t("common.close")} />}
          >
            <X aria-hidden="true" />
          </DialogClose>
          <div className="text-center">
            <div className="mb-3 inline-flex size-14 items-center justify-center rounded-full bg-primary/10">
              <Sparkles className="size-7 text-primary" aria-hidden="true" />
            </div>
            <DialogTitle className="text-xl font-bold">{t("paywall.title")}</DialogTitle>
            <DialogDescription className="mt-2">{t("paywall.text")}</DialogDescription>
          </div>
          <div className="flex flex-col gap-3 pt-1">
            <Button className="w-full" onClick={() => pick("register")}>{t("paywall.register")}</Button>
            <Button variant="outline" className="w-full" onClick={() => pick("login")}>{t("paywall.login")}</Button>
            <DialogClose render={<Button variant="ghost" className="w-full text-muted-foreground" />}>{t("paywall.skip")}</DialogClose>
          </div>
        </DialogContent>
      </Dialog>

      <AuthModal
        open={open && authScreen !== null}
        onClose={onClose}
        onAuthSuccess={onAuthSuccess}
        initialScreen={authScreen ?? "login"}
      />
    </>
  );
}
