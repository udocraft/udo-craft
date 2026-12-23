"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Building2, Check, Clock, CreditCard, Download, ExternalLink, FileText, FolderOpen, Loader2, Mail, Package, Phone, UserRound } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { FileViewer, isImage } from "@/components/file-viewer";
import { generateInvoicePDF } from "@/lib/generate-invoice";
import { aggregateOrderFiles } from "@/lib/aggregateOrderFiles";
import { buttonVariants } from "@udo/ui/components/ui/button-variants";
import { toast } from "sonner";
import { CartVariants } from "@/components/CartVariants";
import { cartDesigns } from "@/lib/cart-designs";
import { formatMoney } from "@/lib/money";
import { orderLines, orderNumber } from "../../_lib/order-lines";
import { CabinetListSkeleton, CabinetNotice, CabinetPage } from "../../_components/CabinetPage";
import { OrderChat } from "../../_components/OrderChat";
import { OrderPayment } from "../../_components/OrderPayment";
import { TelegramLink } from "../../_components/TelegramLink";
import { PROGRESS_STEPS, useCabinet, useStatusConfig, type Message } from "../../_lib/cabinet";

/** Name of a stored file without the folder and the random prefix. */
const fileLabel = (url: string, fallback: string) => {
  const name = url.split("/").pop()?.split("?")[0] || fallback;
  try { return decodeURIComponent(name); } catch { return name; }
};

type Tab = "details" | "chat" | "files";
const TABS: Tab[] = ["details", "chat", "files"];

function Row({ icon: Icon, value, label }: { icon: React.ElementType; value: React.ReactNode; label: string }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="break-words text-sm">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations("cabinet");
  const tCheckout = useTranslations("checkout");
  const tCol = useTranslations("collections");
  const locale = useLocale();
  const statusConfig = useStatusConfig();
  const searchParams = useSearchParams();
  const { leads, loading, loadError, reload, user, unreadByLead } = useCabinet();
  const lead = leads.find((l) => l.id === id);

  const initial = searchParams.get("tab");
  const [tab, setTab] = useState<Tab>(TABS.includes(initial as Tab) ? (initial as Tab) : "details");
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [fileMessages, setFileMessages] = useState<Message[]>([]);

  // Files from chat attachments are only needed on the Files tab.
  useEffect(() => {
    if (tab !== "files" || !lead) return;
    fetch(`/api/cabinet/messages?lead_id=${lead.id}`).then(async (res) => res.ok && setFileMessages((await res.json()) || []));
  }, [tab, lead]);

  const orderFiles = useMemo<string[]>(
    () => (lead ? aggregateOrderFiles(lead as unknown as Parameters<typeof aggregateOrderFiles>[0], fileMessages as unknown as Parameters<typeof aggregateOrderFiles>[1]) : []),
    [lead, fileMessages],
  );

  if (loadError) {
    return (
      <CabinetPage title={t("orders.title")} backHref="/cabinet" backLabel={t("order.back")}>
        <CabinetNotice icon={Package} text={t("orders.loadError")} retryLabel={t("errorPage.retry")} onRetry={reload} />
      </CabinetPage>
    );
  }

  if (loading || !lead) {
    return (
      <CabinetPage title={loading ? t("orders.title") : t("order.notFound")} backHref="/cabinet" backLabel={t("order.back")}>
        {loading ? (
          <div className="mx-auto max-w-3xl px-4 py-6 md:px-6"><CabinetListSkeleton /></div>
        ) : (
          <CabinetNotice icon={Package} text={t("order.notFound")}>
            <Link href="/cabinet" className={buttonVariants({ variant: "outline" })}>{t("order.back")}</Link>
          </CabinetNotice>
        )}
      </CabinetPage>
    );
  }

  const cfg = statusConfig(lead.status);
  const StatusIcon = cfg.icon;
  const cd = lead.customer_data;
  const title = t("orders.number", { id: orderNumber(lead.id) });
  const designs = cartDesigns(orderLines(lead.order_items ?? []));
  const stepIndex = lead.status === "archived" ? PROGRESS_STEPS.length - 1 : Math.max(0, PROGRESS_STEPS.indexOf(lead.status));
  const deliveryLabel = cd.delivery === "nova_poshta_courier" ? tCheckout("np.courier") : cd.delivery ? (["nova_poshta", "ukrposhta", "pickup"].includes(cd.delivery) ? t(`delivery.${cd.delivery}`) : cd.delivery) : null;

  const downloadInvoice = async () => {
    setGeneratingPdf(true);
    try {
      const totalQty = lead.order_items?.reduce((s, i) => s + i.quantity, 0) || 1;
      await generateInvoicePDF({
        items: (lead.order_items || []).map((item) => ({
          productName: item.technical_metadata?.product_name || t("productFallback", { color: item.color }),
          size: item.size,
          color: item.color,
          quantity: item.quantity,
          // Stored unit price when present; legacy items fall back to an even split.
          unitPriceCents: item.unit_price_cents != null ? item.unit_price_cents : Math.round(lead.total_amount_cents / Math.max(1, totalQty)),
          printCostCents: item.unit_price_cents != null ? item.print_cost_cents ?? 0 : 0,
          layers: item.technical_metadata?.layers,
        })),
        number: orderNumber(lead.id),
        contact: { name: cd.name, email: cd.email, phone: cd.phone || "", company: cd.company, edrpou: cd.edrpou },
        createdAt: new Date(lead.created_at),
      });
    } catch (error) {
      console.error("[cabinet] invoice failed", error);
      toast.error(t("details.invoiceError"));
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <>
      {viewerUrl && <FileViewer url={viewerUrl} onClose={() => setViewerUrl(null)} />}
      <CabinetPage
        title={title}
        subtitle={new Date(lead.created_at).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })}
        backHref="/cabinet"
        backLabel={t("order.back")}
        status={<span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${cfg.color}`}><StatusIcon className="size-3" />{cfg.label}</span>}
        tabs={TABS.map((key) => ({ key, label: t(`tabs.${key}`), badge: key === "chat" && tab !== "chat" ? unreadByLead[lead.id] || 0 : 0 }))}
        tab={tab}
        onTabChange={setTab}
        fill={tab === "chat"}
      >
        {tab === "details" && (
          <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 md:px-6">
            <OrderPayment leadId={lead.id} />
            <section aria-label={t("tracking.title")} className="rounded-card border border-border bg-card p-4">
              <h2 className="mb-4 text-sm font-semibold">{t("tracking.title")}</h2>
              <ol className="grid grid-cols-4 gap-2">
                {PROGRESS_STEPS.map((step, i) => {
                  const finished = lead.status === "completed" || lead.status === "archived";
                  const done = finished || i < stepIndex;
                  const current = !finished && i === stepIndex;
                  return (
                    <li key={step} className="flex flex-col items-center gap-1.5 text-center" aria-current={current ? "step" : undefined}>
                      <span className={`flex size-7 items-center justify-center rounded-full border text-xs font-semibold ${done ? "border-primary bg-primary text-primary-foreground" : current ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}>
                        {done ? <Check className="size-3.5" /> : i + 1}
                      </span>
                      <span className={`text-xs leading-tight ${current || done ? "font-medium text-foreground" : "text-muted-foreground"}`}>{t(`status.${step}`)}</span>
                    </li>
                  );
                })}
              </ol>
              <TelegramLink leadId={lead.id} />
            </section>

            <section className="space-y-3 rounded-card border border-border bg-card p-4">
              {(cd.name || cd.company) && <Row icon={UserRound} value={cd.name || cd.company} label={t("profile.name")} />}
              {cd.phone && <Row icon={Phone} value={cd.phone} label={t("details.phone")} />}
              <Row icon={Mail} value={cd.email} label={t("details.email")} />
              {cd.company && <Row icon={Building2} value={cd.company} label={t("details.company")} />}
              {deliveryLabel && <Row icon={Package} value={[deliveryLabel, cd.delivery_details].filter(Boolean).join(": ")} label={t("details.delivery")} />}
              {(cd.payment === "card" || cd.payment === "invoice") && <Row icon={CreditCard} value={tCheckout(`pay.${cd.payment}`)} label={tCheckout("paymentTitle")} />}
              {cd.deadline && <Row icon={Clock} value={new Date(cd.deadline).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })} label={t("details.deadline")} />}
            </section>

            {designs.length > 0 && (
              <section className="rounded-card border border-border bg-card p-4">
                <h2 className="text-sm font-semibold">{t("details.positions", { n: designs.length })}</h2>
                <ul className="divide-y divide-border">
                  {designs.map(({ index, lines, totalCents }) => {
                    const item = lines[0];
                    const image = item.mockupUploadedUrl || item.productImage;
                    return (
                      <li key={index} className="flex gap-3 py-4 last:pb-0">
                        {image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={image} alt="" className="size-16 shrink-0 rounded-xl border border-border bg-muted object-contain" />
                        ) : (
                          <div className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-muted"><Package className="size-5 text-muted-foreground" aria-hidden="true" /></div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-sm font-medium">{item.productName || t("productFallback", { color: item.color })}</p>
                            <p className="shrink-0 text-sm font-semibold tabular-nums">{totalCents > 0 ? formatMoney(totalCents) : null}</p>
                          </div>
                          <CartVariants lines={lines} className="mt-0.5" />
                          {item.printUrl && (
                            <Button variant="link" size="sm" className="-ml-1 h-11 px-1" onClick={() => setViewerUrl(item.printUrl!)}>
                              <ExternalLink aria-hidden="true" /> {t("details.print")}
                            </Button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-4 flex items-baseline justify-between border-t border-border pt-4">
                  <span className="text-sm font-medium">{tCheckout("total")}</span>
                  <span className="text-lg font-semibold tabular-nums">{lead.total_amount_cents > 0 ? formatMoney(lead.total_amount_cents) : tCol("priceOnRequest")}</span>
                </div>
              </section>
            )}

            {cd.attachments?.length ? (
              <section className="rounded-card border border-border bg-card p-4">
                <h2 className="mb-3 text-sm font-semibold">{t("details.attachments", { n: cd.attachments.length })}</h2>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {cd.attachments.map((url, i) =>
                    isImage(url) ? (
                      <button key={i} type="button" onClick={() => setViewerUrl(url)} aria-label={t("files.openFile")} className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={url} alt="" className="aspect-square w-full rounded-md border border-border object-cover transition-opacity hover:opacity-80" />
                      </button>
                    ) : (
                      <button key={i} onClick={() => setViewerUrl(url)} className="flex min-h-11 items-center gap-2 truncate rounded-md border border-border p-2 text-xs text-primary transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        <FileText className="size-4 shrink-0" /><span className="truncate">{fileLabel(url, t("file"))}</span>
                      </button>
                    ),
                  )}
                </div>
              </section>
            ) : null}

            <Button variant="outline" className="w-full sm:w-auto" onClick={downloadInvoice} disabled={generatingPdf}>
              {generatingPdf ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Download className="mr-2 size-4" />}
              {t("details.invoice")}
            </Button>
          </div>
        )}

        {tab === "chat" && user && <OrderChat lead={lead} onOpenFile={setViewerUrl} />}

        {tab === "files" && (
          <div className="mx-auto max-w-3xl px-4 py-6 md:px-6">
            {orderFiles.length === 0 ? (
              <CabinetNotice icon={FolderOpen} text={t("files.empty")} />
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {orderFiles.map((url, i) =>
                  isImage(url) ? (
                    <button key={i} onClick={() => setViewerUrl(url)} aria-label={t("files.openFile")} className="block aspect-square overflow-hidden rounded-md border border-border transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="" className="size-full object-cover" />
                    </button>
                  ) : (
                    <button key={i} onClick={() => setViewerUrl(url)} aria-label={t("files.openFile")} className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-md border border-border bg-muted p-2 transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <FileText className="size-6 shrink-0 text-muted-foreground" />
                      <span className="w-full truncate text-center text-xs leading-tight text-muted-foreground">{fileLabel(url, t("file"))}</span>
                    </button>
                  ),
                )}
              </div>
            )}
          </div>
        )}
      </CabinetPage>
    </>
  );
}
