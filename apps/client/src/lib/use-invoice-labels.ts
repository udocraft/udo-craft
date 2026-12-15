"use client";

import { useTranslations } from "next-intl";
import type { InvoiceLabels } from "@/lib/generate-invoice";

const METHODS = ["dtf", "embroidery", "screen", "sublimation", "patch"] as const;
const NOTES = ["prices", "production", "contact"] as const;

/** All text for the price estimate PDF, in the visitor's language ("invoice" messages). */
export function useInvoiceLabels(): InvoiceLabels {
  const t = useTranslations("invoice");
  return {
    title: t("title"),
    reference: t("reference"),
    date: t("date"),
    customer: t("customer"),
    seller: t("seller"),
    sellerName: t("sellerName"),
    sellerAddress: t("sellerAddress"),
    colItem: t("colItem"),
    colQty: t("colQty"),
    colUnit: t("colUnit"),
    colTotal: t("colTotal"),
    size: t("size"),
    color: t("color"),
    textLayer: t("textLayer"),
    methods: Object.fromEntries(METHODS.map((m) => [m, t(`methods.${m}`)])),
    discount: t("discount", { pct: "{pct}" }),
    subtotal: t("subtotal"),
    discountTotal: t("discountTotal"),
    total: t("total"),
    vat: t("vat"),
    notesTitle: t("notesTitle"),
    notes: NOTES.map((n) => t(`notes.${n}`)),
    page: (n, total) => t("page", { n, total }),
    fileName: t("fileName"),
  };
}
