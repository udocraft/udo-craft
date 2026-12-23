"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Copy, CreditCard, Loader2, RefreshCw, Send, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import type { Payment, PaymentAttempt } from "@udo/shared/integrations/payments";
import { INTEGRATIONS, type PaymentProvider } from "@udo/shared/integrations/catalog";
import { confirmAction } from "@/components/confirm-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Row = Payment & { url: string; provider: PaymentProvider | null; attempt_status: PaymentAttempt["status"] | null; details: Record<string, string> };
interface Data {
  provider: PaymentProvider | null;
  can_refund: boolean;
  payments: Row[];
}

const PURPOSES: Record<Payment["purpose"], string> = { full: "Уся сума", deposit: "Передплата 50%", balance: "Залишок", custom: "Інша сума" };
const STATUSES: Record<Payment["status"], string> = {
  pending: "Очікує оплати", processing: "Обробляється", paid: "Оплачено", partially_refunded: "Частково повернено", refunded: "Повернено", cancelled: "Скасовано",
};
const uah = (cents: number) => `${(cents / 100).toLocaleString("uk-UA", { minimumFractionDigits: 2 })} ₴`;

export function PaymentsCard({ leadId, totalCents, paidCents, onMoneyChange }: {
  leadId: string;
  totalCents: number;
  paidCents: number;
  /** The order's payment status changed: reload the order. */
  onMoneyChange: () => void;
}) {
  const [data, setData] = useState<Data | null>(null);
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [purpose, setPurpose] = useState<Payment["purpose"]>(paidCents > 0 ? "balance" : "full");
  const [amount, setAmount] = useState("");

  const load = useCallback(async () => {
    const res = await fetch(`/api/payments?lead_id=${leadId}`).catch(() => null);
    if (res?.ok) setData(await res.json());
    else if (res?.status === 403) setDenied(true);
    else toast.error("Не вдалося завантажити платежі");
  }, [leadId]);
  useEffect(() => { load(); }, [load]);

  const post = async (key: string, url: string, body: object) => {
    setBusy(key);
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await res.json().catch(() => ({}));
      await load();
      if (!res.ok) { toast.error(result.error ?? "Не вдалося виконати"); return null; }
      if (result.warning) toast.warning(result.warning);
      return result;
    } finally {
      setBusy(null);
    }
  };

  const copy = (url: string) => navigator.clipboard.writeText(url).then(() => toast.success("Посилання скопійовано"), () => toast.error("Не вдалося скопіювати"));

  const create = async (send: boolean) => {
    const cents = Math.round(Number(amount.replace(",", ".")) * 100);
    if (purpose === "custom" && !(cents > 0)) { toast.error("Вкажіть суму"); return; }
    const result = await post(send ? "send" : "create", "/api/payments", { lead_id: leadId, purpose, send, ...(purpose === "custom" ? { amount_cents: cents } : {}) });
    if (result && !result.warning) toast.success(send ? "Посилання надіслано клієнту" : "Посилання створено");
  };

  const act = async (row: Row, action: "refresh" | "cancel" | "refund" | "send") => {
    if (action === "refund" && !(await confirmAction({ title: `Повернути ${uah(row.paid_cents - row.refunded_cents)}?`, description: "Гроші повернуться на картку клієнта. Скасувати повернення не можна.", action: "Повернути гроші" }))) return;
    const result = await post(`${action}-${row.id}`, `/api/payments/${row.id}`, { action });
    if (!result) return;
    if (action === "send") { if (!result.warning) toast.success("Посилання надіслано клієнту"); return; }
    toast.success(STATUSES[result.status as Payment["status"]] ?? "Готово");
    onMoneyChange();
  };

  if (denied) return null;
  const open = data?.payments.some((p) => p.status === "pending" || p.status === "processing");
  const left = totalCents - paidCents;
  return (
    <Card className="shadow-none border-border/60">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm font-medium"><CreditCard className="size-4 text-muted-foreground" />Оплата карткою</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!data && <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />}

        {data?.payments.map((row) => {
          const active = row.status === "pending" || row.status === "processing";
          const spinning = (action: string) => busy === `${action}-${row.id}`;
          return (
            <div key={row.id} className="space-y-2 rounded-lg border border-border p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold tabular-nums">{uah(row.amount_cents)}</p>
                  <p className="text-xs text-muted-foreground">
                    {[PURPOSES[row.purpose], row.provider && INTEGRATIONS[row.provider].title, row.details.card].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <Badge variant={row.status === "paid" ? "default" : "secondary"}>{STATUSES[row.status]}</Badge>
              </div>
              {row.status === "partially_refunded" && <p className="text-xs text-muted-foreground">Повернено {uah(row.refunded_cents)}</p>}
              {row.status === "pending" && row.attempt_status === "failed" && row.details.error && (
                <p className="text-xs text-destructive">Остання спроба: {row.details.error}</p>
              )}
              <div className="flex flex-wrap gap-1.5">
                {row.status === "pending" && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => copy(row.url)}><Copy className="size-3.5" />Копіювати</Button>
                    <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => act(row, "send")}>
                      {spinning("send") ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}Надіслати
                    </Button>
                  </>
                )}
                {row.attempt_status && row.status !== "refunded" && row.status !== "cancelled" && (
                  <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => act(row, "refresh")}>
                    <RefreshCw className={spinning("refresh") ? "size-3.5 animate-spin" : "size-3.5"} />Оновити
                  </Button>
                )}
                {active && (
                  <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => act(row, "cancel")}>
                    {spinning("cancel") ? <Loader2 className="size-3.5 animate-spin" /> : <X className="size-3.5" />}Скасувати
                  </Button>
                )}
                {data.can_refund && row.paid_cents > row.refunded_cents && (
                  <Button size="sm" variant="ghost" className="text-destructive" disabled={busy !== null} onClick={() => act(row, "refund")}>
                    {spinning("refund") ? <Loader2 className="size-3.5 animate-spin" /> : <Undo2 className="size-3.5" />}Повернути
                  </Button>
                )}
              </div>
            </div>
          );
        })}

        {data && !data.provider && (
          <p className="text-sm text-muted-foreground">
            Увімкніть monobank або Portmone в <Link href="/settings?tab=integrations" className="text-primary hover:underline">інтеграціях</Link>.
          </p>
        )}
        {data?.provider && !open && totalCents <= 0 && <p className="text-sm text-muted-foreground">Щоб створити посилання, вкажіть суму замовлення.</p>}
        {data?.provider && !open && totalCents > 0 && left <= 0 && !data.payments.length && <p className="text-sm text-muted-foreground">Замовлення вже оплачено.</p>}
        {data?.provider && !open && left > 0 && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="payment-purpose">Що сплатити</Label>
              <Select value={purpose} onValueChange={(v) => setPurpose(v as Payment["purpose"])}>
                <SelectTrigger id="payment-purpose"><SelectValue>{PURPOSES[purpose]}</SelectValue></SelectTrigger>
                <SelectContent>
                  {paidCents > 0
                    ? <SelectItem value="balance">Залишок: {uah(left)}</SelectItem>
                    : <><SelectItem value="full">Уся сума: {uah(totalCents)}</SelectItem><SelectItem value="deposit">Передплата 50%: {uah(Math.ceil(totalCents / 2))}</SelectItem></>}
                  <SelectItem value="custom">Інша сума</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {purpose === "custom" && (
              <div className="space-y-1.5">
                <Label htmlFor="payment-amount">Сума, ₴</Label>
                <Input id="payment-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={`до ${uah(left)}`} />
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={busy !== null} onClick={() => create(true)}>
                {busy === "send" ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}Надіслати посилання
              </Button>
              <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => create(false)}>
                {busy === "create" && <Loader2 className="size-3.5 animate-spin" />}Лише створити
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
