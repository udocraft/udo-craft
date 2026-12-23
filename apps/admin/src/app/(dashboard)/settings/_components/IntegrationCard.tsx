"use client";

import { useState } from "react";
import { ChevronDown, Copy, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { INTEGRATIONS, type IntegrationView } from "@udo/shared/integrations/catalog";
import { confirmAction } from "@/components/confirm-action";
import { AdminFormRow } from "@/components/admin-layout";
import { SettingsCard } from "@/components/settings-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusIndicator } from "@/components/ui/status-indicator";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export type SendIntegration = (method: "PUT" | "POST" | "PATCH" | "DELETE", body?: object) => Promise<IntegrationView | null>;

function Status({ view }: { view: IntegrationView }) {
  if (view.enabled) return <StatusIndicator status="ok" label="Працює" />;
  if (view.testOk === false) return <StatusIndicator status="error" label="Ключі не працюють" />;
  if (view.testOk) return <StatusIndicator status="info" label="Перевірено, вимкнено" />;
  return <span className="text-xs text-muted-foreground">Не підключено</span>;
}

export function IntegrationCard({ view, icon: Icon, onChange, note, children }: {
  view: IntegrationView;
  icon: React.ElementType;
  /** Reloads the list: switching one payment system on switches the other off. */
  onChange: () => Promise<void>;
  note?: string;
  /** Settings that make sense once the keys work. */
  children?: (send: SendIntegration, busy: boolean) => React.ReactNode;
}) {
  const definition = INTEGRATIONS[view.provider];
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<"save" | "check" | "switch" | "settings" | "delete" | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const panelId = `integration-${view.provider}`;

  const request = async (kind: NonNullable<typeof busy>, method: Parameters<SendIntegration>[0], body?: object) => {
    setBusy(kind);
    try {
      const res = await fetch(`/api/integrations/${view.provider}`, {
        method, headers: { "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const result = await res.json().catch(() => null);
      await onChange();
      if (!res.ok) { toast.error(result?.error ?? "Не вдалося зберегти"); return null; }
      return result as IntegrationView;
    } catch {
      toast.error("Немає з'єднання");
      return null;
    } finally {
      setBusy(null);
    }
  };

  const report = (next: IntegrationView | null) => {
    if (!next) return;
    if (next.testOk) toast.success(next.testMessage ?? "Підключено");
    else toast.error(next.testMessage ?? "Ключі не працюють");
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const next = await request("save", "PUT", values);
    if (next) setValues({});
    report(next);
  };

  const toggle = async (on: boolean) => {
    const next = await request("switch", "POST", { action: on ? "enable" : "disable" });
    if (next) toast.success(on ? `${definition.title}: увімкнено` : `${definition.title}: вимкнено`);
  };

  const copy = async (value: string) => {
    await navigator.clipboard.writeText(value).then(() => toast.success("Скопійовано"), () => toast.error("Не вдалося скопіювати"));
  };

  const changed = Object.values(values).some((v) => v.trim());
  return (
    <SettingsCard className="space-y-0 p-0">
      <div className="flex items-center gap-3 p-4">
        <Icon className="size-5 shrink-0 text-primary" aria-hidden />
        <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={panelId}>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold text-foreground">{definition.title}</span>
            <Status view={view} />
          </span>
          <span className="mt-0.5 block text-sm text-muted-foreground">{definition.description}</span>
        </button>
        <Switch
          aria-label={`${definition.title}: увімкнути`} checked={view.enabled} onCheckedChange={toggle}
          disabled={busy !== null || (!view.enabled && !view.testOk)}
        />
        <Button variant="ghost" size="icon" onClick={() => setOpen(!open)} aria-label={open ? "Згорнути" : "Налаштувати"} aria-expanded={open} aria-controls={panelId}>
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
        </Button>
      </div>

      {open && (
        <div id={panelId} className="space-y-5 border-t border-border p-4">
          {note && <p className="text-sm text-muted-foreground">{note}</p>}
          {view.source === "env" && (
            <p className="text-sm text-muted-foreground">Зараз ключі беруться зі змінних сервера. Збережені тут матимуть перевагу.</p>
          )}
          <form onSubmit={save} className="space-y-4">
            {definition.fields.map((field) => (
              <AdminFormRow key={field.key} label={field.label} description={field.hint} required={!field.optional}>
                <Input
                  aria-label={field.label} type={field.secret ? "password" : "text"} autoComplete={field.secret ? "new-password" : "off"} spellCheck={false}
                  className="font-mono text-xs" disabled={busy !== null}
                  placeholder={field.secret ? view.secretHints[field.key] ?? "Вставте ключ" : ""}
                  value={values[field.key] ?? (field.secret ? "" : String(view.config[field.key] ?? ""))}
                  onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                />
              </AdminFormRow>
            ))}
            {view.testMessage && (
              <p role="status" className={cn("text-sm", view.testOk ? "text-muted-foreground" : "text-destructive")}>
                {view.testMessage}
                {view.testedAt && ` · перевірено ${new Date(view.testedAt).toLocaleString("uk-UA", { dateStyle: "short", timeStyle: "short" })}`}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              {view.source === "db" && !view.enabled && (
                <Button
                  type="button" variant="ghost" size="sm" disabled={busy !== null}
                  onClick={async () => { if (await confirmAction({ title: `Видалити ключі «${definition.title}»?`, description: "Інтеграція не працюватиме, доки ви не введете ключі знову.", action: "Видалити ключі" }) && await request("delete", "DELETE")) setValues({}); }}
                >
                  <Trash2 className="size-3.5" />Видалити ключі
                </Button>
              )}
              {view.source && (
                <Button type="button" variant="outline" size="sm" disabled={busy !== null || changed} onClick={async () => report(await request("check", "POST", { action: "check" }))}>
                  {busy === "check" && <Loader2 className="size-3.5 animate-spin" />}Перевірити
                </Button>
              )}
              <Button type="submit" size="sm" disabled={busy !== null || !changed}>
                {busy === "save" && <Loader2 className="size-3.5 animate-spin" />}Зберегти й перевірити
              </Button>
            </div>
          </form>

          {view.copy.length > 0 && (
            <div className="space-y-3 border-t border-border pt-4">
              {view.copy.map((row) => (
                <AdminFormRow key={row.label} label={row.label}>
                  <div className="flex gap-2">
                    <Input readOnly aria-label={row.label} value={row.value} className="font-mono text-xs" onFocus={(e) => e.target.select()} />
                    <Button type="button" variant="outline" size="icon" aria-label={`Скопіювати: ${row.label}`} onClick={() => copy(row.value)}>
                      <Copy className="size-4" />
                    </Button>
                  </div>
                </AdminFormRow>
              ))}
            </div>
          )}

          {view.testOk !== false && view.source && children && (
            <div className="space-y-5 border-t border-border pt-4">
              {children((method, body) => request("settings", method, body), busy !== null)}
            </div>
          )}
        </div>
      )}
    </SettingsCard>
  );
}
