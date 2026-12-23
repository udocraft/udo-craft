"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** Opens the client bot already connected to this order. */
export function TelegramLink({ leadId }: { leadId: string }) {
  const t = useTranslations("cabinet.tracking");
  const [busy, setBusy] = useState(false);
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    fetch("/api/cabinet/telegram-link")
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => setAvailable(!!body?.available))
      .catch(() => {});
  }, []);

  if (!available) return null;

  const open = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/cabinet/telegram-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lead_id: leadId }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      // Not window.open: browsers block a new tab that opens after a request.
      window.location.href = (await res.json()).url;
    } catch {
      toast.error(t("telegramError"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">{t("telegramDesc")}</p>
      <Button variant="outline" className="shrink-0" onClick={open} disabled={busy}>
        {busy ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Send className="mr-2 size-4" />}
        {t("telegram")}
      </Button>
    </div>
  );
}
