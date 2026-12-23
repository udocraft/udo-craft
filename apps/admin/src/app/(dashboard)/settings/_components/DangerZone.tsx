"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { RESET_GROUPS, RESET_PHRASE, isResetPhrase, resolveResetGroups, type ResetGroupKey } from "@/lib/data-reset";
import { cn } from "@/lib/utils";

interface ResetInfo { enabled: boolean; groups: { key: ResetGroupKey; count: number | null }[] }

const records = (n: number) => {
  const form = new Intl.PluralRules("uk-UA").select(n);
  return `${n.toLocaleString("uk-UA")} ${form === "one" ? "запис" : form === "few" ? "записи" : "записів"}`;
};

/** Erasing shop data. Rendered only for administrators who may do it. */
export function DangerZone() {
  const [info, setInfo] = useState<ResetInfo | null>(null);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    // 403 for everyone else: they are not shown a button they cannot use.
    const res = await fetch("/api/admin/hard-reset").catch(() => null);
    setInfo(res?.ok ? await res.json() : null);
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (!info) return null;

  return (
    <section aria-labelledby="danger-zone" className="rounded-xl border border-destructive/30 bg-card">
      <div className="border-b border-destructive/20 px-6 py-4">
        <h3 id="danger-zone" className="font-semibold text-destructive">Небезпечна зона</h3>
        <p className="mt-1 text-sm text-muted-foreground">Дії, які не можна скасувати. Цей блок бачать лише адміністратори.</p>
      </div>
      <div className="flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="text-sm font-medium">Видалити дані магазину</p>
          <p className="text-sm text-muted-foreground">
            {info.enabled
              ? "Ви самі виберете, що видалити. Користувачі, доступи та інтеграції залишаться."
              : "Вимкнено для захисту даних. Увімкнути може розробник: HARD_RESET_ENABLED=true на сервері."}
          </p>
        </div>
        <Button type="button" variant="outline" className="shrink-0 text-destructive hover:text-destructive" disabled={!info.enabled} onClick={() => setOpen(true)}>
          Вибрати дані
        </Button>
      </div>
      <ResetDialog info={info} open={open} onOpenChange={setOpen} onDone={load} />
    </section>
  );
}

function ResetDialog({ info, open, onOpenChange, onDone }: {
  info: ResetInfo;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: () => Promise<void>;
}) {
  const id = useId();
  const [step, setStep] = useState<"choose" | "confirm">("choose");
  const [chosen, setChosen] = useState<ResetGroupKey[]>([]);
  const [phrase, setPhrase] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Always starts with nothing chosen and nothing typed.
  useEffect(() => {
    if (open) { setStep("choose"); setChosen([]); setPhrase(""); setPassword(""); setError(null); }
  }, [open]);

  const groups = resolveResetGroups(chosen) ?? [];
  const countOf = (key: ResetGroupKey) => info.groups.find((g) => g.key === key)?.count ?? null;
  const counts = groups.map((g) => countOf(g.key));
  const total = counts.some((c) => c === null) ? null : counts.reduce<number>((sum, c) => sum + (c ?? 0), 0);
  const ready = groups.length > 0 && isResetPhrase(phrase) && password.length > 0;

  const erase = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/hard-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: phrase, password, groups: groups.map((g) => g.key) }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        toast.success(`Готово. Видалено: ${records(body.deleted ?? 0)}`);
        onOpenChange(false);
      } else {
        setError(body?.error ?? "Не вдалося видалити дані");
      }
      if (res.ok || body?.deleted) await onDone();
    } catch {
      setError("Зв'язок перервався. Частину даних могло бути видалено: оновіть сторінку й перевірте.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next); }}>
      <AlertDialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 data-[size=default]:max-w-[calc(100%-2rem)] data-[size=default]:sm:max-w-lg">
        <AlertDialogHeader className="place-items-start px-6 pb-4 pt-6 text-left">
          <p className="text-sm text-muted-foreground">Крок {step === "choose" ? 1 : 2} з 2</p>
          <AlertDialogTitle>{step === "choose" ? "Що видалити?" : "Перевірте й підтвердьте"}</AlertDialogTitle>
          <AlertDialogDescription className="text-left">
            {step === "choose"
              ? "Виберіть розділи. На цьому кроці ще нічого не видаляється."
              : "Скасувати видалення не можна. Відновити дані можна лише з резервної копії бази."}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {step === "choose" ? (
          <div className="min-h-0 flex-1 divide-y divide-border overflow-y-auto border-y border-border">
            {RESET_GROUPS.map((group) => {
              const own = chosen.includes(group.key);
              const needed = !own && groups.includes(group);
              const count = countOf(group.key);
              return (
                <label key={group.key} className={cn("flex gap-3 px-6 py-4 transition-colors", needed ? "bg-muted/40" : "cursor-pointer hover:bg-muted/40")}>
                  <Checkbox
                    className="mt-0.5" checked={own || needed} disabled={needed}
                    onCheckedChange={(on) => setChosen((prev) => (on ? [...prev, group.key] : prev.filter((k) => k !== group.key)))}
                    aria-describedby={`${id}-${group.key}`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-medium">{group.label}</span>
                      <span className="shrink-0 text-muted-foreground">{count === null ? "—" : count === 0 ? "порожньо" : records(count)}</span>
                    </span>
                    <span id={`${id}-${group.key}`} className="mt-0.5 block text-sm text-muted-foreground">
                      {group.description}
                      {needed && <span className="mt-1 block text-foreground">Додано автоматично: товар не можна видалити, поки він є в замовленні.</span>}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        ) : (
          <form id={`${id}-form`} className="min-h-0 flex-1 space-y-5 overflow-y-auto border-y border-border px-6 py-5" onSubmit={(e) => { e.preventDefault(); void erase(); }}>
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
              <p className="font-medium">Буде видалено{total !== null && `: ${records(total)}`}</p>
              <ul className="mt-2 space-y-1">
                {groups.map((g) => (
                  <li key={g.key} className="flex justify-between gap-3">
                    <span>{g.label}</span>
                    <span className="text-muted-foreground">{countOf(g.key)?.toLocaleString("uk-UA") ?? "—"}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-phrase`}>Введіть «{RESET_PHRASE}»</Label>
              <Input id={`${id}-phrase`} value={phrase} onChange={(e) => setPhrase(e.target.value)} autoComplete="off" autoFocus spellCheck={false} disabled={busy} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-password`}>Ваш пароль</Label>
              <Input id={`${id}-password`} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" disabled={busy} />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </form>
        )}

        <AlertDialogFooter className="m-0 rounded-b-xl px-6 py-4">
          {step === "choose" ? (
            <>
              <AlertDialogCancel>Скасувати</AlertDialogCancel>
              <Button type="button" disabled={groups.length === 0} onClick={() => setStep("confirm")}>Далі</Button>
            </>
          ) : (
            <>
              <Button type="button" variant="outline" disabled={busy} onClick={() => { setStep("choose"); setError(null); }}>Назад</Button>
              <Button type="submit" form={`${id}-form`} variant="destructive" disabled={!ready || busy}>
                {busy && <Loader2 className="size-4 animate-spin" />}{busy ? "Видаляємо…" : "Видалити назавжди"}
              </Button>
            </>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
