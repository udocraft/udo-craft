"use client";

import { useState } from "react";
import { Link2, Loader2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { SettingsCard } from "@/components/settings-card";
import { SettingsRow } from "@/components/settings-row";
import { Button } from "@/components/ui/button";
import { StatusIndicator } from "@/components/ui/status-indicator";

type Status = { ok: boolean; detail: string };
const ROWS = [
  { key: "client", label: "Telegram-бот для клієнтів" },
  { key: "team", label: "Telegram-бот команди" },
  { key: "instagram", label: "Instagram" },
] as const;

export function ChannelsCard() {
  const [status, setStatus] = useState<Record<(typeof ROWS)[number]["key"], Status> | null>(null);
  const [busy, setBusy] = useState<"setup" | "link" | null>(null);

  const connect = async () => {
    setBusy("setup");
    const res = await fetch("/api/telegram/setup", { method: "POST" });
    if (res.ok) setStatus(await res.json());
    else toast.error("Не вдалося перевірити канали");
    setBusy(null);
  };

  const linkAccount = async () => {
    setBusy("link");
    const res = await fetch("/api/telegram/staff-link", { method: "POST" });
    const body = await res.json().catch(() => null);
    setBusy(null);
    if (!res.ok) { toast.error(body?.error ?? "Не вдалося створити посилання"); return; }
    window.location.href = body.url;
  };

  return (
    <SettingsCard
      title={<span className="flex items-center gap-2"><MessageCircle className="size-4 text-primary" />Канали повідомлень</span>}
      description="Telegram та Instagram, які надходять у розділ «Повідомлення»."
    >
      <div className="space-y-5">
        {ROWS.map(({ key, label }) => (
          <SettingsRow
            key={key} label={label} description={status?.[key].detail ?? "Натисніть «Підключити», щоб перевірити"}
            action={status ? <StatusIndicator status={status[key].ok ? "ok" : "error"} label={status[key].ok ? "Готово" : "Увага"} /> : null}
          />
        ))}
        <SettingsRow
          label="Мій Telegram" description="Потрібно, щоб ваші відповіді в групі команди надходили клієнтам"
          action={
            <Button variant="outline" size="sm" onClick={linkAccount} disabled={busy !== null}>
              {busy === "link" ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
              Прив&apos;язати мій Telegram
            </Button>
          }
        />
        <div className="flex justify-end pt-2">
          <Button size="sm" onClick={connect} disabled={busy !== null}>
            {busy === "setup" && <Loader2 className="size-3.5 animate-spin" />}
            Підключити
          </Button>
        </div>
      </div>
    </SettingsCard>
  );
}
