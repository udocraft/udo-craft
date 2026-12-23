"use client";

import { useState } from "react";
import { Loader2, Package, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { NpOption } from "@udo/shared/integrations/nova-poshta";
import { confirmAction } from "@/components/confirm-action";
import { NovaPoshtaPicker } from "@/components/nova-poshta-picker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Waybill as StoredWaybill } from "@/lib/integrations/nova-poshta";

const PAYERS = { Recipient: "Отримувач", Sender: "Відправник" } as const;

/** 0XXXXXXXXX, +380XXXXXXXXX and the like become 380XXXXXXXXX. */
function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 10 && digits.startsWith("0") ? `38${digits}` : digits;
}

function Field({ id, label, ...props }: { id: string; label: string } & React.ComponentProps<typeof Input>) {
  return <div className="space-y-1.5"><Label htmlFor={id}>{label}</Label><Input id={id} {...props} /></div>;
}

export function Waybill({ leadId, waybill, customer, totalCents, onChange }: {
  leadId: string;
  waybill: Partial<StoredWaybill> | null | undefined;
  customer: { name: string; phone?: string; delivery_details?: string };
  totalCents: number;
  onChange: () => void;
}) {
  const url = `/api/erp/orders/${leadId}/nova-poshta-waybill`;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [city, setCity] = useState<NpOption | null>(null);
  const [warehouse, setWarehouse] = useState<NpOption | null>(null);
  const [payer, setPayer] = useState<keyof typeof PAYERS>("Recipient");
  const [firstName = "", ...rest] = customer.name.trim().split(/\s+/);

  const send = async (method: "POST" | "DELETE", body?: object) => {
    setBusy(true);
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(result.error ?? "Не вдалося виконати"); return null; }
      onChange();
      return result;
    } catch {
      toast.error("Немає з'єднання. Перед повтором перевірте ТТН у кабінеті Нової пошти");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const create = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    const phone = normalizePhone(value("phone"));
    if (!/^380\d{9}$/.test(phone)) { toast.error("Перевірте телефон отримувача"); return; }
    if (!city || !warehouse) { toast.error("Оберіть місто й відділення"); return; }
    const result = await send("POST", {
      recipient: { lastName: value("lastName"), firstName: value("firstName"), middleName: value("middleName") || undefined, phone },
      city, warehouse, payer, description: value("description"),
      weightKg: Number(value("weight").replace(",", ".")), seats: Number(value("seats")), costUah: Math.round(Number(value("cost").replace(",", "."))),
    });
    if (result) { toast.success(`ТТН створено: ${result.number}`); setOpen(false); }
  };

  if (waybill?.ref) {
    return (
      <div className="space-y-2 rounded-lg border border-border p-3">
        <div>
          <p className="text-xs text-muted-foreground">ТТН Нової пошти</p>
          <p className="font-mono text-sm font-semibold">{waybill.number}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {[waybill.destination, waybill.delivery_date && `доставка ${waybill.delivery_date}`, waybill.cost_uah && `${waybill.cost_uah} ₴`].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="outline" onClick={() => window.open(url, "_blank", "noopener")}><Printer className="size-3.5" />Наклейка</Button>
          <Button
            size="sm" variant="ghost" className="text-destructive" disabled={busy}
            onClick={async () => { if (await confirmAction({ title: `Видалити ТТН ${waybill.number}?`, description: "Накладну буде видалено в Новій пошті. За потреби створіть нову.", action: "Видалити ТТН" }) && await send("DELETE")) toast.success("ТТН видалено"); }}
          >
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}Видалити
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <Button variant="secondary" size="sm" className="h-9 w-full justify-start" onClick={() => setOpen(true)}><Package className="mr-2 size-4" />Створити ТТН</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Нова ТТН</DialogTitle></DialogHeader>
          <form onSubmit={create} className="space-y-4">
            {customer.delivery_details && <p className="rounded-lg bg-muted p-3 text-sm">Клієнт вказав: {customer.delivery_details}</p>}
            <NovaPoshtaPicker idPrefix="recipient" city={city} warehouse={warehouse} onChange={(c, w) => { setCity(c); setWarehouse(w); }} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="ttn-first" name="firstName" label="Ім'я" defaultValue={firstName} required minLength={2} />
              <Field id="ttn-last" name="lastName" label="Прізвище" defaultValue={rest.join(" ")} required minLength={2} />
              <Field id="ttn-middle" name="middleName" label="По батькові (необов'язково)" />
              <Field id="ttn-phone" name="phone" label="Телефон" type="tel" defaultValue={customer.phone} required />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <Field id="ttn-weight" name="weight" label="Вага, кг" inputMode="decimal" defaultValue="1" required />
              <Field id="ttn-seats" name="seats" label="Місць" type="number" min={1} max={100} defaultValue="1" required />
              <Field id="ttn-cost" name="cost" label="Оцінка, ₴" inputMode="numeric" defaultValue={Math.max(1, Math.round(totalCents / 100))} required />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="ttn-description" name="description" label="Вміст" defaultValue="Одяг" required minLength={3} maxLength={100} />
              <div className="space-y-1.5">
                <Label htmlFor="ttn-payer">Доставку сплачує</Label>
                <Select value={payer} onValueChange={(v) => setPayer(v as keyof typeof PAYERS)}>
                  <SelectTrigger id="ttn-payer"><SelectValue>{PAYERS[payer]}</SelectValue></SelectTrigger>
                  <SelectContent>{Object.entries(PAYERS).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Скасувати</Button>
              <Button type="submit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />}Створити ТТН</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
