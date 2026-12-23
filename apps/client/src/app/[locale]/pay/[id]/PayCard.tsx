"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Clock, CreditCard, Loader2, RotateCcw, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

type Status = "pending" | "processing" | "paid" | "partially_refunded" | "refunded" | "cancelled";

interface Props {
  id: string;
  orderNumber: string;
  purpose: "full" | "deposit" | "balance" | "custom";
  amountCents: number;
  initialStatus: Status;
  /** The customer has just come back from the bank. */
  returned: boolean;
}

const POLL_MS = 4000;
const MAX_POLLS = 15;
const RESULT = {
  processing: { icon: Clock, tone: "text-muted-foreground" },
  paid: { icon: CheckCircle2, tone: "text-success" },
  partially_refunded: { icon: RotateCcw, tone: "text-muted-foreground" },
  refunded: { icon: RotateCcw, tone: "text-muted-foreground" },
  cancelled: { icon: XCircle, tone: "text-muted-foreground" },
} as const;

export function PayCard({ id, orderNumber, purpose, amountCents, initialStatus, returned }: Props) {
  const t = useTranslations("pay");
  const locale = useLocale();
  const [status, setStatus] = useState<Status>(initialStatus);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"startError" | null>(null);
  const amount = new Intl.NumberFormat(locale, { style: "currency", currency: "UAH" }).format(amountCents / 100);

  // Banks confirm some payments a few seconds later.
  useEffect(() => {
    if (status !== "processing") return;
    let polls = 0;
    const timer = setInterval(async () => {
      polls += 1;
      if (polls >= MAX_POLLS) clearInterval(timer);
      const res = await fetch(`/api/payments/${id}`).catch(() => null);
      const next = res?.ok ? (await res.json()).status : null;
      if (next) setStatus(next);
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [id, status]);

  const pay = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/payments/${id}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      if (body.url) {
        window.location.assign(body.url);
        return; // Stay busy until the bank's page opens.
      }
      setStatus(body.status);
    } catch {
      setError("startError");
    }
    setBusy(false);
  };

  const result = status === "pending" ? null : RESULT[status];
  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <h1 className="text-xl font-semibold">{t("title")}</h1>
      <dl className="mt-5 space-y-3 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">{t("order")}</dt>
          <dd className="font-medium">№ {orderNumber}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">{t("for")}</dt>
          <dd className="font-medium">{t(`purpose.${purpose}`)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 border-t border-border pt-3">
          <dt className="text-muted-foreground">{t("amount")}</dt>
          <dd className="text-2xl font-semibold tabular-nums">{amount}</dd>
        </div>
      </dl>

      <div aria-live="polite">
        {result ? (
          <div className="mt-6 flex items-start gap-3 rounded-lg bg-muted p-4">
            <result.icon className={`mt-0.5 size-5 shrink-0 ${result.tone}`} />
            <div>
              <p className="font-medium">{t(`status.${status}.title`)}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t(`status.${status}.text`)}</p>
            </div>
          </div>
        ) : (
          <>
            {(returned || error) && (
              <p role="alert" className="mt-6 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{t(error ?? "notPaid")}</p>
            )}
            <Button size="lg" className="mt-6 w-full" onClick={pay} disabled={busy}>
              {busy ? <Loader2 className="mr-2 size-4 animate-spin" /> : <CreditCard className="mr-2 size-4" />}
              {t("payButton", { amount })}
            </Button>
            <p className="mt-3 text-center text-xs text-muted-foreground">{t("secure")}</p>
          </>
        )}
      </div>
    </section>
  );
}
