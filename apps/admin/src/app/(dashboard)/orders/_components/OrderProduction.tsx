"use client";

import Link from "next/link";
import { ArrowRight, Factory } from "lucide-react";
import { LinkButton } from "@/components/link-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { newProductionHref } from "@/lib/leads/links";
import { docNumber, PRODUCTION_STATUS_LABELS, useDocs, type ProductionOrder } from "../../erp/_lib/documents";

/** Production documents of one order. */
export function OrderProduction({ leadId, canCreate }: { leadId: string; canCreate: boolean }) {
  const { items, loading, error, refetch } = useDocs<ProductionOrder>(`/api/erp/production-orders?lead_id=${leadId}`);
  return (
    <Card className="shadow-none border-border/60">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm font-medium"><Factory className="size-4 text-muted-foreground" aria-hidden="true" />Виробництво</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {loading ? (
          <p className="text-muted-foreground">Завантаження…</p>
        ) : error ? (
          <p className="text-muted-foreground">Не вдалося завантажити документи. <button type="button" onClick={refetch} className="text-primary hover:underline">Повторити</button></p>
        ) : items.length === 0 ? (
          <p className="text-muted-foreground">Документів ще немає</p>
        ) : (
          <ul className="space-y-1">
            {items.map((doc) => (
              <li key={doc.id}>
                <Link href={`/erp/production/${doc.id}`} className="-mx-2 flex min-h-11 items-center gap-2 rounded-lg px-2 hover:bg-muted/50">
                  <span className="font-mono text-xs">{docNumber(doc.id)}</span>
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">{doc.quantity} шт. · {PRODUCTION_STATUS_LABELS[doc.status] ?? doc.status}</span>
                  <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {canCreate && <LinkButton href={newProductionHref(leadId)} variant="outline" size="sm" className="w-full">Передати у виробництво</LinkButton>}
      </CardContent>
    </Card>
  );
}
