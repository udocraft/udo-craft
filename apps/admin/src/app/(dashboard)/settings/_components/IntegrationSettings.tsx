"use client";

import { useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import type { IntegrationView } from "@udo/shared/integrations/catalog";
import type { NpOption } from "@udo/shared/integrations/nova-poshta";
import { NovaPoshtaPicker } from "@/components/nova-poshta-picker";
import { SettingsRow } from "@/components/settings-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { SendIntegration } from "./IntegrationCard";

type Props = { view: IntegrationView; send: SendIntegration; busy: boolean; reload: () => Promise<void> };

export function KeycrmSettings({ view, send, busy, reload }: Props) {
  const [syncing, setSyncing] = useState(false);
  const lastSync = view.config.last_sync_at as string | undefined;

  const sync = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/keycrm/sync", { method: "POST", headers: { "Content-Type": "application/json" } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(`Синхронізовано: ${data.created} нових, ${data.updated} оновлено`);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Не вдалося синхронізувати");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <>
      <SettingsRow
        label="Автоматична синхронізація" description="Синхронізувати при відкритті сторінки замовлень"
        action={<Switch aria-label="Автоматична синхронізація" checked={view.config.auto_sync === true} disabled={busy} onCheckedChange={(auto_sync) => send("PATCH", { auto_sync })} />}
      />
      <SettingsRow
        label="Кількість сторінок" description="Скільки останніх сторінок замовлень (по 50) перевіряти за раз (1–10)"
        action={
          <Input
            type="number" min={1} max={10} className="w-20 text-center" aria-label="Кількість сторінок" disabled={busy}
            defaultValue={Number(view.config.sync_pages ?? 2)}
            onBlur={(e) => {
              const pages = Number(e.target.value);
              if (Number.isInteger(pages) && pages >= 1 && pages <= 10 && pages !== Number(view.config.sync_pages ?? 2)) send("PATCH", { sync_pages: pages });
            }}
          />
        }
      />
      <SettingsRow
        label="Остання синхронізація" description={lastSync ? new Date(lastSync).toLocaleString("uk-UA") : "Ніколи"}
        action={
          <Button variant="outline" size="sm" onClick={sync} disabled={!view.enabled || syncing}>
            {syncing ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}Синхронізувати зараз
          </Button>
        }
      />
    </>
  );
}

export function NovaPoshtaSettings({ view, send, busy }: Props) {
  const saved = view.config as { sender?: { name: string; phone: string }; sender_city?: NpOption; sender_warehouse?: NpOption };
  const [city, setCity] = useState<NpOption | null>(saved.sender_city ?? null);
  const [warehouse, setWarehouse] = useState<NpOption | null>(saved.sender_warehouse ?? null);
  const changed = !!city && !!warehouse && warehouse.ref !== saved.sender_warehouse?.ref;

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium">Звідки відправляєте</p>
        {saved.sender && <p className="text-[13px] text-muted-foreground">Відправник: {saved.sender.name}, {saved.sender.phone}</p>}
      </div>
      <NovaPoshtaPicker idPrefix="sender" city={city} warehouse={warehouse} onChange={(c, w) => { setCity(c); setWarehouse(w); }} />
      <div className="flex justify-end">
        <Button
          size="sm" disabled={busy || !changed}
          onClick={async () => { if (await send("PATCH", { sender_city: city!, sender_warehouse: warehouse! })) toast.success("Відділення відправлення збережено"); }}
        >
          Зберегти відділення
        </Button>
      </div>
    </div>
  );
}
