"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { OrderLine } from "@/lib/leads/order-items";
import { OrderLines } from "../../orders/_components/OrderLines";

/** Loads the products of one order. Mount with `key={orderId}` so another order starts clean. */
export function OrderProducts({ orderId }: { orderId: string }) {
  const [lines, setLines] = useState<OrderLine[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    fetch(`/api/leads/${orderId}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((lead: { order_items?: OrderLine[] }) => { if (current) setLines(lead.order_items ?? []); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [orderId, attempt]);

  if (failed) {
    return (
      <div role="alert" className="space-y-2">
        <p className="text-xs text-muted-foreground">Не вдалося завантажити товари</p>
        <Button variant="outline" size="sm" className="w-full" onClick={() => { setFailed(false); setAttempt((n) => n + 1); }}>
          Спробувати ще раз
        </Button>
      </div>
    );
  }
  if (!lines) return <Skeleton className="h-20 w-full" role="status" aria-label="Завантаження товарів" />;
  return <OrderLines lines={lines} />;
}
