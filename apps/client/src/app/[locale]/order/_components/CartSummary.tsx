"use client";

import React, { useEffect, useRef, useState } from "react";
import { AttachmentError, uploadAttachments } from "@/lib/attachments";
import { cartDesigns } from "@/lib/cart-designs";
import { formatMoney } from "@/lib/money";
import { CartVariants } from "@/components/CartVariants";
import { MockupViewer } from "@/components/MockupViewer";
import { Button } from "@/components/ui/button";
import { generateInvoicePDF } from "@/lib/generate-invoice";
import { getSessionId, getVisitorId, track } from "@/lib/analytics";
import { FileDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { sound } from "@/lib/sound";
import type { PrintLayer } from "@udo/shared";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ContactForm, checkoutErrors, type CheckoutField } from "./ContactForm";
import { scrollBehavior } from "@/lib/motion";

const FIELDS: CheckoutField[] = ["name", "phone", "email", "delivery"];

// ── Types ─────────────────────────────────────────────────────────────────

export interface CartItem {
  productId: string;
  productName: string;
  productImage: string;
  productPrice: number;
  unitPriceCents: number;
  printCostCents: number;
  quantity: number;
  size: string;
  color: string;
  itemNote?: string;
  layers?: PrintLayer[];
  mockupDataUrl?: string;
  mockupUploadedUrl?: string;
  mockupBackDataUrl?: string;
  mockupsMap?: Record<string, string>;
  offsetTopMm?: number;
  /** Shared by the sizes and colours of one design. */
  designGroupId?: string;
}

export interface ContactData {
  name: string;
  email: string;
  phone: string;
  company: string;
  edrpou: string;
  socialNetwork: string;
  socialHandle: string;
  delivery: string;
  novaPoshtaDetails: string;
  /** "card" (payment link after confirmation) or "invoice" (bank transfer). Nothing is charged on the site. */
  payment: string;
  source: string;
  sourceDetails: string;
  deadline: string;
  comment: string;
}

const SESSION_KEY = "client-order-draft";

export interface CartSummaryProps {
  cart: CartItem[];
  contact: ContactData;
  setContact: (c: ContactData) => void;
  setStep: (s: "select" | "contact") => void;
  onEditCartItem: (i: number) => void;
  onSubmitSuccess: (email: string, telegramUrl?: string | null) => void;
  extraFiles: File[];
  setExtraFiles: (files: File[]) => void;
}

// ── Component ─────────────────────────────────────────────────────────────

export function CartSummary({ cart, contact, setContact, setStep, onEditCartItem, onSubmitSuccess, extraFiles, setExtraFiles }: CartSummaryProps) {
  const t = useTranslations("checkout");
  const tErr = useTranslations("checkoutErrors");
  const tCab = useTranslations("cabinet");
  const tCol = useTranslations("collections");
  const tCart = useTranslations("cart");
  const formRef = useRef<HTMLDivElement>(null);
  const [touched, setTouched] = useState<Partial<Record<CheckoutField, boolean>>>({});
  const errors = checkoutErrors(contact, { required: tErr("required"), phone: tErr("phone"), email: tErr("email"), branch: t("np.required") });
  const [submitting, setSubmitting] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  // Idempotency key: reused if the same cart is resubmitted after a network error,
  // so a retry returns the order already saved instead of creating a duplicate.
  const requestIdRef = useRef<string | null>(null);
  useEffect(() => { requestIdRef.current = null; }, [cart]);

  const totalCents = cart.reduce(
    (sum, item) => sum + (item.unitPriceCents + item.printCostCents) * item.quantity,
    0
  );

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    toast.dismiss(); // the message of an earlier attempt is out of date now
    requestIdRef.current ??= crypto.randomUUID();
    sound.button();
    try {
      let attachmentUrls: string[] = [];
      if (extraFiles.length > 0) {
        attachmentUrls = await uploadAttachments(extraFiles, "/api/upload");
      }

      const orderItems = cart.map((item) => {
        const layerUrls: { url: string; type: string; side: string; kind?: string; textContent?: string; textFont?: string; textColor?: string; sizeLabel?: string; sizeMinCm?: number; sizeMaxCm?: number; priceCents?: number; isComboChild?: boolean }[] = [];
        for (const layer of (item.layers ?? [])) {
          // isComboChild is sent so the server prices combo prints once, as the editor does.
          const isComboChild = layer.isComboChild || undefined;
          if (layer.kind === "text") {
            layerUrls.push({ url: "", type: layer.type, side: layer.side, kind: "text", textContent: layer.textContent, textFont: layer.textFont, textColor: layer.textColor, sizeLabel: layer.sizeLabel, sizeMinCm: layer.sizeMinCm, sizeMaxCm: layer.sizeMaxCm, priceCents: layer.priceCents, isComboChild });
            continue;
          }
          const url = layer.uploadedUrl;
          if (!url) continue;
          layerUrls.push({ url, type: layer.type, side: layer.side, sizeLabel: layer.sizeLabel, sizeMinCm: layer.sizeMinCm, sizeMaxCm: layer.sizeMaxCm, priceCents: layer.priceCents, isComboChild });
        }
        return {
          product_id: item.productId,
          size: item.size,
          color: item.color,
          quantity: item.quantity,
          mockup_url: item.mockupUploadedUrl,
          custom_print_url: layerUrls[0]?.url,
          unit_price_cents: item.unitPriceCents,
          print_cost_cents: item.printCostCents,
          technical_metadata: {
            unit_price_cents: item.unitPriceCents,
            print_cost_cents: item.printCostCents,
            ...(item.offsetTopMm !== undefined ? { offset_top_mm: item.offsetTopMm } : {}),
            layers: layerUrls,
            ...(item.designGroupId ? { design_group_id: item.designGroupId } : {}),
            product_image_url: item.productImage || undefined,
            product_name: item.productName,
            ...(item.itemNote ? { item_note: item.itemNote } : {}),
          },
        };
      });

      const leadRes = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "new",
          customer_data: {
            name: contact.name,
            email: contact.email,
            phone: contact.phone,
            company: contact.company || undefined,
            edrpou: contact.edrpou || undefined,
            social_channel: contact.socialHandle ? `${contact.socialNetwork}:${contact.socialHandle}` : undefined,
            delivery: contact.delivery,
            delivery_details: contact.novaPoshtaDetails || undefined,
            payment: contact.payment,
            source: contact.source || undefined,
            source_details: contact.sourceDetails || undefined,
            deadline: contact.deadline || undefined,
            comment: contact.comment || undefined,
            attachments: attachmentUrls,
          },
          total_amount_cents: Math.round(totalCents),
          order_items: orderItems,
          visitor_id: getVisitorId(),
          session_id: getSessionId(),
          client_request_id: requestIdRef.current,
          initial_message: [
            contact.comment ? `Коментар: ${contact.comment}` : null,
            contact.source ? `Як дізнались: ${contact.source}${contact.sourceDetails ? ` — ${contact.sourceDetails}` : ""}` : null,
          ].filter(Boolean).join("\n"),
        }),
      });

      if (!leadRes.ok) throw new Error((await leadRes.json().catch(() => ({}))).error || "Order request failed");
      const lead = await leadRes.json();

      track("form_submit", { form: "order", lead_id: lead.id });
      sessionStorage.removeItem(SESSION_KEY);
      sound.celebration();
      onSubmitSuccess(contact.email, lead.telegram_url);
    } catch (err) {
      console.error("[handleSubmit]", err);
      toast.error(err instanceof AttachmentError ? tCab("files.notUploaded", { name: err.fileName }) : t("submitError"));
      sound.caution();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadInvoice = async () => {
    setGeneratingPdf(true);
    try {
      await generateInvoicePDF({
        items: cart.map((item) => ({
          productName: item.productName,
          productImage: item.productImage,
          size: item.size, color: item.color, quantity: item.quantity,
          listPriceCents: item.productPrice,
          unitPriceCents: item.unitPriceCents,
          printCostCents: item.printCostCents,
          printUrl: item.mockupDataUrl,
          layers: item.layers?.map((l) => ({
            type: l.type, sizeLabel: l.sizeLabel, sizeMinCm: l.sizeMinCm,
            sizeMaxCm: l.sizeMaxCm, priceCents: l.priceCents, kind: l.kind, textContent: l.textContent,
          })),
        })),
        contact: { name: contact.name, email: contact.email, phone: contact.phone, company: contact.company || undefined, edrpou: contact.edrpou || undefined },
        createdAt: new Date(),
      });
    } catch { toast.error(tCab("details.invoiceError")); }
    finally { setGeneratingPdf(false); }
  };

  const shown = (key: CheckoutField) => (touched[key] ? errors[key] : null);

  const confirm = () => {
    const firstInvalid = FIELDS.find((k) => errors[k]);
    if (firstInvalid) {
      setTouched({ name: true, phone: true, email: true, delivery: true });
      const target = firstInvalid === "delivery"
        ? formRef.current?.querySelector<HTMLElement>('input[name="delivery"]:checked')
        : formRef.current?.querySelector<HTMLElement>(`#order-${firstInvalid}`);
      target?.focus();
      target?.scrollIntoView({ block: "center", behavior: scrollBehavior() });
      sound.caution();
      return;
    }
    void handleSubmit();
  };

  if (cart.length === 0) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-20 text-center">
        <p className="text-h4 font-semibold">{t("emptyCart")}</p>
        <Button onClick={() => setStep("select")}>{t("toCatalog")}</Button>
      </div>
    );
  }

  const productsCents = cart.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
  const printCents = cart.reduce((sum, item) => sum + item.printCostCents * item.quantity, 0);
  const confirmLabel = submitting ? <><Loader2 className="size-4 animate-spin" aria-hidden="true" /> {t("submitting")}</> : t("submit");

  return (
    <div className="mx-auto grid max-w-5xl gap-6 pb-28 lg:grid-cols-[minmax(0,1fr)_22rem] lg:pb-0">
      <div ref={formRef}>
        <h1 className="mb-4 text-h3 font-semibold">{t("placeOrder")}</h1>
        <ContactForm
          contact={contact}
          setContact={setContact}
          errors={{ name: shown("name"), phone: shown("phone"), email: shown("email"), delivery: shown("delivery") }}
          onBlur={(key) => setTouched((prev) => ({ ...prev, [key]: true }))}
          extraFiles={extraFiles}
          setExtraFiles={setExtraFiles}
        />
      </div>

      <aside aria-labelledby="order-summary-title" className="self-start rounded-card border border-border bg-card p-5 lg:sticky lg:top-20">
        <h2 id="order-summary-title" className="text-h4 font-semibold">{t("summaryTitle")}</h2>
        <ul className="mt-4 divide-y divide-border">
          {cartDesigns(cart).map(({ index: i, lines: [item], lines, totalCents: designCents }) => (
            <li key={i} className="flex gap-3 py-3 first:pt-0">
              <div className="size-14 shrink-0 overflow-hidden rounded-lg border border-border bg-background">
                <MockupViewer images={item.mockupsMap} frontUrl={item.mockupDataUrl ?? item.mockupUploadedUrl} backUrl={item.mockupBackDataUrl} fallbackUrl={item.productImage} alt={item.productName} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{item.productName}</p>
                <CartVariants lines={lines} />
                <Button variant="link" size="sm" className="-ml-1 h-11 min-w-11 px-1" onClick={() => onEditCartItem(i)} aria-label={`${t("edit")}: ${item.productName}`}>{t("edit")}</Button>
              </div>
              <p className="shrink-0 text-sm font-semibold tabular-nums">{designCents > 0 ? formatMoney(designCents) : tCol("priceOnRequest")}</p>
            </li>
          ))}
        </ul>

        <dl className="mt-2 space-y-2 border-t border-border pt-4 text-sm">
          <div className="flex justify-between"><dt className="text-muted-foreground">{t("subtotal")}</dt><dd className="tabular-nums">{formatMoney(productsCents)}</dd></div>
          {printCents > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">{t("printCost")}</dt><dd className="tabular-nums">{formatMoney(printCents)}</dd></div>}
          <div className="flex justify-between"><dt className="text-muted-foreground">{t("deliveryTitle")}</dt><dd>{contact.delivery === "pickup" ? t("free") : t("byCarrier")}</dd></div>
          <div className="flex items-baseline justify-between border-t border-border pt-3">
            <dt className="font-medium">{t("total")}</dt>
            <dd className="text-h3 font-semibold tabular-nums">{totalCents > 0 ? formatMoney(totalCents) : tCol("priceOnRequest")}</dd>
          </div>
        </dl>

        {cart.some((item) => item.unitPriceCents === 0) && <p className="mt-2 text-sm text-muted-foreground">{tCart("requestNote")}</p>}
        <Button size="lg" className="mt-4 hidden w-full lg:inline-flex" onClick={confirm} disabled={submitting}>{confirmLabel}</Button>
        <Button variant="link" className="mt-2 w-full" onClick={handleDownloadInvoice} disabled={generatingPdf}>
          {generatingPdf ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <FileDown className="size-4" aria-hidden="true" />}
          {tCab("details.offer")}
        </Button>
        <p className="mt-3 text-xs text-muted-foreground">
          {t.rich("agree", {
            privacy: (chunks) => <Link href="/privacy" className="underline underline-offset-2">{chunks}</Link>,
            terms: (chunks) => <Link href="/terms" className="underline underline-offset-2">{chunks}</Link>,
          })}
        </p>
      </aside>

      {/* Mobile: total and the one primary action stay in reach. */}
      <div data-sticky-bar className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t border-border bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <div className="shrink-0 whitespace-nowrap">
          <p className="text-xs text-muted-foreground">{t("total")}</p>
          <p className="text-lg font-semibold tabular-nums">{totalCents > 0 ? formatMoney(totalCents) : tCol("priceOnRequest")}</p>
        </div>
        <Button size="lg" className="flex-1" onClick={confirm} disabled={submitting}>{confirmLabel}</Button>
      </div>
    </div>
  );
}
