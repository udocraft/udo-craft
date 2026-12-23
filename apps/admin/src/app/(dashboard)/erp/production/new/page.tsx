"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AdminSection } from "@/components/admin-layout";
import { FormPage } from "@/components/page-templates";
import { orderHref } from "@/lib/leads/links";
import type { OrderLine } from "@/lib/leads/order-items";
import { EMPTY_LINE, productionLines, type ProductionLineForm } from "@/lib/leads/production-lines";
import { Field, PickSelect, leadOptions, useCreateDoc, useLookups, type LeadOption } from "../../_lib/documents";

type OrderForProduction = LeadOption & { customer_data?: { deadline?: string }; order_items?: OrderLine[] };

export default function NewProductionPage() {
  return (
    <Suspense>
      <NewProduction />
    </Suspense>
  );
}

function NewProduction() {
  const fromLeadId = useSearchParams().get("leadId") ?? "";
  const { leads, skus, products } = useLookups();
  const { submit, saving } = useCreateDoc("/erp/production", "/api/erp/production-orders", "Замовлення на виробництво створено");
  const [leadId, setLeadId] = useState(fromLeadId);
  const [order, setOrder] = useState<OrderForProduction | null>(null);
  const [lines, setLines] = useState<ProductionLineForm[]>([EMPTY_LINE]);
  const [edited, setEdited] = useState(false);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    setOrder(null);
    if (!leadId) return;
    let alive = true;
    fetch(`/api/leads/${leadId}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((lead: OrderForProduction) => { if (alive) setOrder(lead); })
      .catch(() => { if (alive) toast.error("Не вдалося завантажити замовлення"); });
    return () => { alive = false; };
  }, [leadId]);

  // The lines follow the order until someone changes them by hand. SKUs may arrive after it.
  useEffect(() => {
    if (edited || !order?.order_items?.length) return;
    setLines(productionLines(order.order_items, skus, order.customer_data?.deadline));
  }, [order, skus, edited]);

  const change = (index: number, patch: Partial<ProductionLineForm>) => {
    setEdited(true);
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  };
  const options = leadOptions(order && !leads.some((l) => l.id === order.id) ? [order, ...leads] : leads);

  return (
    <FormPage
      title="Новий виробничий документ"
      backHref={fromLeadId ? orderHref(fromLeadId) : "/erp/production"}
      breadcrumbs={[{ label: "Виробництво", href: "/erp/production" }, { label: "Новий" }]}
      submitLabel="Створити документ"
      submitting={saving}
      onSubmit={(e) => {
        e.preventDefault();
        if (lines.some((l) => !l.product_id && !l.variant_sku_id)) return toast.error("Оберіть продукт або SKU в кожній позиції");
        if (lines.some((l) => !Number.isInteger(l.quantity) || l.quantity < 1)) return toast.error("Вкажіть кількість у кожній позиції");
        submit({
          lead_id: leadId || null,
          notes: notes || null,
          lines: lines.map((l) => ({ ...l, variant_sku_id: l.variant_sku_id || null, product_id: l.product_id || null, due_date: l.due_date || null })),
        });
      }}
    >
      <AdminSection title="Замовлення">
        <Field label="Замовлення / клієнт">
          <PickSelect value={leadId} onChange={(v) => { setLeadId(v); setEdited(false); setLines([EMPTY_LINE]); }} placeholder="Замовлення" allowNone="Без замовлення" options={options} />
        </Field>
      </AdminSection>

      {lines.map((line, i) => (
        <AdminSection
          key={i}
          title={`Позиція ${i + 1}`}
          actions={lines.length > 1 && (
            <Button type="button" variant="ghost" size="icon-sm" aria-label={`Прибрати позицію ${i + 1}`} onClick={() => { setEdited(true); setLines((prev) => prev.filter((_, idx) => idx !== i)); }}>
              <Trash2 className="size-4" />
            </Button>
          )}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Продукт">
              <PickSelect value={line.product_id} onChange={(v) => change(i, { product_id: v, variant_sku_id: "" })} placeholder="Оберіть продукт" options={products.map((p) => ({ value: p.id, label: p.name }))} />
            </Field>
            <Field label="Варіація SKU">
              <PickSelect value={line.variant_sku_id} onChange={(v) => change(i, { variant_sku_id: v })} placeholder="SKU" allowNone="Без SKU" options={skus.filter((s) => !line.product_id || s.product_id === line.product_id).map((s) => ({ value: s.id, label: `${s.sku} · ${s.size}` }))} />
            </Field>
            <Field label="Кількість">
              <Input type="number" min="1" value={line.quantity || ""} onChange={(e) => change(i, { quantity: Number(e.target.value) })} />
            </Field>
            <Field label="Термін">
              <Input type="date" value={line.due_date} onChange={(e) => change(i, { due_date: e.target.value })} />
            </Field>
          </div>
          <Field label="Що зробити">
            <Textarea rows={2} value={line.comment} onChange={(e) => change(i, { comment: e.target.value })} placeholder="Розмір, колір, друк, пошиття…" />
          </Field>
        </AdminSection>
      ))}
      <Button type="button" variant="outline" onClick={() => { setEdited(true); setLines((prev) => [...prev, EMPTY_LINE]); }}><Plus className="size-4" />Додати позицію</Button>

      <AdminSection title="Нотатки">
        <Textarea aria-label="Нотатки" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Коментар до всього документа" />
      </AdminSection>
    </FormPage>
  );
}
