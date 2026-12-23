"use client";

import { useState } from "react";
import { Link2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { SettingsCard } from "@/components/settings-card";
import { SettingsRow } from "@/components/settings-row";
import { Button } from "@/components/ui/button";

/** For every manager, also those who cannot see the keys. */
export function MyTelegramCard() {
  const [busy, setBusy] = useState(false);

  const linkAccount = async () => {
    setBusy(true);
    const res = await fetch("/api/telegram/staff-link", { method: "POST" }).catch(() => null);
    const body = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) { toast.error(body?.error ?? "Не вдалося створити посилання"); return; }
    window.location.href = body.url;
  };

  return (
    <SettingsCard className="p-4">
      <SettingsRow
        label="Мій Telegram" description="Потрібно, щоб ваші відповіді в групі команди надходили клієнтам"
        action={
          <Button variant="outline" size="sm" onClick={linkAccount} disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
            Прив&apos;язати мій Telegram
          </Button>
        }
      />
    </SettingsCard>
  );
}
