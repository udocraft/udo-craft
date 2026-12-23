"use client";

import { useLocale, useTranslations } from "next-intl";
import { ChevronRight, MessageCircle } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@udo/ui/components/ui/button-variants";
import { CabinetListSkeleton, CabinetNotice, CabinetPage, UnreadBadge } from "../_components/CabinetPage";
import { useCabinet, useStatusConfig } from "../_lib/cabinet";
import { orderNumber } from "../_lib/order-lines";

/** Conversations are per order, so this lists orders and opens each one's chat. */
export default function MessagesPage() {
  const t = useTranslations("cabinet");
  const locale = useLocale();
  const statusConfig = useStatusConfig();
  const { leads, loading, loadError, reload, unreadByLead } = useCabinet();
  const sorted = [...leads].sort((a, b) => (unreadByLead[b.id] || 0) - (unreadByLead[a.id] || 0));

  return (
    <CabinetPage title={t("messages.title")} subtitle={t("messages.subtitle")}>
      <div className="mx-auto max-w-4xl px-4 py-6 md:px-6">
        {loading ? (
          <CabinetListSkeleton />
        ) : loadError ? (
          <CabinetNotice icon={MessageCircle} text={t("orders.loadError")} retryLabel={t("errorPage.retry")} onRetry={reload} />
        ) : sorted.length === 0 ? (
          <CabinetNotice icon={MessageCircle} text={t("noOrders")}>
            <Link href="/order" className={buttonVariants()}>{t("toCatalog")}</Link>
          </CabinetNotice>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
            {sorted.map((lead) => {
              const unread = unreadByLead[lead.id] || 0;
              return (
                <li key={lead.id}>
                  <Link href={`/cabinet/orders/${lead.id}?tab=chat`} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <MessageCircle className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{t("orders.number", { id: orderNumber(lead.id) })}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {statusConfig(lead.status).label} · {new Date(lead.created_at).toLocaleDateString(locale, { day: "numeric", month: "short" })}
                      </p>
                    </div>
                    {unread > 0 && <UnreadBadge count={unread} />}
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
