"use client";

import { useLocale, useTranslations } from "next-intl";
import { ChevronRight, Package } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@udo/ui/components/ui/button-variants";
import { formatMoney } from "@/lib/money";
import { cartDesigns } from "@/lib/cart-designs";
import { CabinetListSkeleton, CabinetNotice, CabinetPage, UnreadBadge } from "./_components/CabinetPage";
import { useCabinet, useStatusConfig, type Lead } from "./_lib/cabinet";
import { orderLines, orderNumber } from "./_lib/order-lines";

/** What was ordered: a customer has many orders, and their own name on each says nothing. */
const orderTitle = (lead: Lead) => {
  const designs = cartDesigns(orderLines(lead.order_items ?? []));
  const names = [...new Set(designs.map((d) => d.lines[0].productName).filter(Boolean))].join(", ");
  const unnamed = designs.filter((d) => !d.lines[0].productName).length;
  return names && unnamed ? `${names} +${unnamed}` : names;
};

export default function OrdersPage() {
  const t = useTranslations("cabinet");
  const locale = useLocale();
  const statusConfig = useStatusConfig();
  const { leads, loading, loadError, reload, unreadByLead } = useCabinet();

  return (
    <CabinetPage title={t("orders.title")} subtitle={t("orders.subtitle")}>
      <div className="mx-auto max-w-4xl px-4 py-6 md:px-6">
        {loading ? (
          <CabinetListSkeleton />
        ) : loadError ? (
          <CabinetNotice icon={Package} text={t("orders.loadError")} retryLabel={t("errorPage.retry")} onRetry={reload} />
        ) : leads.length === 0 ? (
          <CabinetNotice icon={Package} text={t("noOrders")}>
            <Link href="/order" className={buttonVariants()}>{t("toCatalog")}</Link>
          </CabinetNotice>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
            {leads.map((lead) => {
              const cfg = statusConfig(lead.status);
              const unread = unreadByLead[lead.id] || 0;
              return (
                <li key={lead.id}>
                  <Link href={`/cabinet/orders/${lead.id}`} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{orderTitle(lead) || t("orders.number", { id: orderNumber(lead.id) })}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {orderTitle(lead) && `#${orderNumber(lead.id)} · `}{new Date(lead.created_at).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })}
                        <span className="sm:hidden"> · {cfg.label}</span>
                      </p>
                    </div>
                    {unread > 0 && (
                      <UnreadBadge count={unread} />
                    )}
                    <span className={`max-sm:hidden shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${cfg.color}`}>{cfg.label}</span>
                    {lead.total_amount_cents > 0 && <span className="shrink-0 text-right text-sm font-semibold tabular-nums sm:w-24">{formatMoney(lead.total_amount_cents)}</span>}
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </CabinetPage>
  );
}
