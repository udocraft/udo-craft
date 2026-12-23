"use client";

import { useCallback, useEffect, useState } from "react";
import { Bot, CreditCard, Instagram, Package, Truck, Users } from "lucide-react";
import type { IntegrationProvider, IntegrationView } from "@udo/shared/integrations/catalog";
import { Button } from "@/components/ui/button";
import { IntegrationCard } from "./IntegrationCard";
import { KeycrmSettings, NovaPoshtaSettings } from "./IntegrationSettings";
import { MyTelegramCard } from "./MyTelegramCard";
import { CardSkeleton } from "./skeletons";

const GROUPS: { title: string; note?: string; items: { provider: IntegrationProvider; icon: React.ElementType; note?: string }[] }[] = [
  {
    title: "Оплата карткою",
    note: "Працює одна платіжна система. Коли вмикаєте другу, перша вимикається. Відкриті раніше платежі вона завершить.",
    items: [
      { provider: "monobank", icon: CreditCard },
      { provider: "portmone", icon: CreditCard, note: "Попросіть менеджера Portmone увімкнути JSON-сповіщення на адресу нижче. Фіскальні чеки для Portmone потрібно налаштувати окремо." },
    ],
  },
  { title: "Доставка й замовлення", items: [{ provider: "nova_poshta", icon: Truck }, { provider: "keycrm", icon: Package }] },
  {
    title: "Канали повідомлень",
    items: [
      { provider: "telegram_client", icon: Bot },
      { provider: "telegram_team", icon: Users },
      { provider: "instagram", icon: Instagram, note: "Після збереження вставте Callback URL і Verify token у застосунку Meta: Instagram → Webhooks, поля messages і messaging_postbacks." },
    ],
  },
];

export function IntegrationsTab() {
  const [views, setViews] = useState<IntegrationView[] | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "forbidden" | "error">("loading");

  const load = useCallback(async () => {
    const res = await fetch("/api/integrations").catch(() => null);
    if (res?.ok) { setViews(await res.json()); setState("ready"); }
    else setState((prev) => (prev === "ready" ? prev : res?.status === 403 ? "forbidden" : "error"));
  }, []);
  useEffect(() => { load(); }, [load]);

  if (state === "loading") return <CardSkeleton rows={3} />;
  return (
    <div className="space-y-8">
      {state === "forbidden" && <p className="text-sm text-muted-foreground">Ключі інтеграцій бачить і змінює лише адміністратор.</p>}
      {state === "error" && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-border p-4">
          <p className="text-sm">Не вдалося завантажити інтеграції.</p>
          <Button variant="outline" size="sm" onClick={load}>Спробувати ще раз</Button>
        </div>
      )}
      {views && GROUPS.map((group) => (
        <section key={group.title} className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold">{group.title}</h2>
            {group.note && <p className="mt-1 text-sm text-muted-foreground">{group.note}</p>}
          </div>
          {group.items.map(({ provider, icon, note }) => {
            const view = views.find((v) => v.provider === provider)!;
            return (
              <IntegrationCard key={provider} view={view} icon={icon} note={note} onChange={load}>
                {provider === "keycrm" ? (send, busy) => <KeycrmSettings view={view} send={send} busy={busy} reload={load} />
                  : provider === "nova_poshta" ? (send, busy) => <NovaPoshtaSettings view={view} send={send} busy={busy} reload={load} />
                  : undefined}
              </IntegrationCard>
            );
          })}
        </section>
      ))}
      <MyTelegramCard />
    </div>
  );
}
