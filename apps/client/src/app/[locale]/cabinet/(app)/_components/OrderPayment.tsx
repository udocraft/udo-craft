"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CreditCard } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

interface Payment {
  id: string;
  amount_cents: number;
  purpose: string;
  status: string;
  paid_cents: number;
  refunded_cents: number;
  paid_at: string | null;
}

/** The manager's payment link while it waits to be paid, and a record of what was paid or returned. */
export function OrderPayment({ leadId }: { leadId: string }) {
  const t = useTranslations("pay");
  const locale = useLocale();
  const [open, setOpen] = useState<Payment | null>(null);
  const [history, setHistory] = useState<Payment[]>([]);

  useEffect(() => {
    let current = true;
    fetch(`/api/cabinet/payments?lead_id=${leadId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (!current) return;
        setOpen(body?.payment ?? null);
        setHistory(body?.history ?? []);
      })
      .catch(() => {});
    return () => { current = false; };
  }, [leadId]);

  const money = (cents: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "UAH" }).format(cents / 100);
  const date = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });

  return (
    <>
      {open && (
        <section className="flex flex-col gap-3 rounded-card border border-primary/40 bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold">{t(open.status === "processing" ? "status.processing.title" : "waiting")}</h2>
            <p className="text-sm text-muted-foreground">{t(`purpose.${open.purpose}`)}</p>
          </div>
          <Button asChild className="shrink-0">
            <Link href={`/pay/${open.id}`}><CreditCard className="mr-2 size-4" />{t("payButton", { amount: money(open.amount_cents) })}</Link>
          </Button>
        </section>
      )}
      {history.length > 0 && (
        <section aria-label={t("title")} className="rounded-card border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">{t("title")}</h2>
          <ul className="divide-y divide-border">
            {history.map((payment) => (
              <li key={payment.id} className="flex items-start justify-between gap-4 py-3 last:pb-0">
                <div>
                  <p className="text-sm">{t(`purpose.${payment.purpose}`)}</p>
                  <p className="text-sm text-muted-foreground">
                    {t(`status.${payment.status}.title`)}{payment.paid_at && ` · ${date(payment.paid_at)}`}
                  </p>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <p className="text-sm font-semibold">{money(payment.paid_cents || payment.amount_cents)}</p>
                  {payment.refunded_cents > 0 && <p className="text-sm text-muted-foreground">−{money(payment.refunded_cents)}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
