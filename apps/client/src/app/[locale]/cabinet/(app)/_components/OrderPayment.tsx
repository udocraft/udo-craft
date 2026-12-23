"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CreditCard } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

/** Shown only while the manager's payment link for this order is waiting to be paid. */
export function OrderPayment({ leadId }: { leadId: string }) {
  const t = useTranslations("pay");
  const locale = useLocale();
  const [payment, setPayment] = useState<{ id: string; amount_cents: number; purpose: string } | null>(null);

  useEffect(() => {
    let current = true;
    fetch(`/api/cabinet/payments?lead_id=${leadId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => current && setPayment(body?.payment ?? null))
      .catch(() => {});
    return () => { current = false; };
  }, [leadId]);

  if (!payment) return null;
  const amount = new Intl.NumberFormat(locale, { style: "currency", currency: "UAH" }).format(payment.amount_cents / 100);
  return (
    <section className="flex flex-col gap-3 rounded-card border border-primary/40 bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-sm font-semibold">{t("waiting")}</h2>
        <p className="text-sm text-muted-foreground">{t(`purpose.${payment.purpose}`)}</p>
      </div>
      <Button asChild className="shrink-0">
        <Link href={`/pay/${payment.id}`}><CreditCard className="mr-2 size-4" />{t("payButton", { amount })}</Link>
      </Button>
    </section>
  );
}
