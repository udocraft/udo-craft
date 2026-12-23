import { PRINT_TYPES } from "@udo/shared";
import { fetchCompany, invoiceSupplier } from "@udo/shared/company";
import { drawInvoice, formatUah, loadInvoiceFonts } from "@udo/shared/invoice";

export interface InvoiceItem {
  productName: string;
  size: string;
  color: string;
  quantity: number;
  /** Final garment price per unit; the volume discount is already in it. */
  unitPriceCents: number;
  /** Garment price per unit before the discount, to show how much was taken off. */
  listPriceCents?: number;
  /** Print price per unit. */
  printCostCents?: number;
  printAreaLabel?: string;
  printUrl?: string;
  layers?: {
    type: string;
    sizeLabel?: string;
    sizeMinCm?: number;
    sizeMaxCm?: number;
    priceCents?: number;
    kind?: string;
    textContent?: string;
  }[];
}

export interface InvoiceData {
  items: InvoiceItem[];
  contact: {
    name: string;
    email: string;
    phone: string;
    company?: string;
    edrpou?: string;
  };
  /** Order number. Without it the order is not placed yet, so the document is an offer. */
  number?: string;
  createdAt?: Date;
}

/** Prices of one row. They come from the order as they are; nothing is discounted here again. */
export function invoiceRow(item: Pick<InvoiceItem, "quantity" | "unitPriceCents" | "listPriceCents" | "printCostCents">) {
  const print = item.printCostCents ?? 0;
  const list = Math.max(item.listPriceCents ?? 0, item.unitPriceCents);
  return {
    unitCents: item.unitPriceCents + print,
    listCents: list + print,
    discountPct: list > 0 ? Math.round((1 - item.unitPriceCents / list) * 100) : 0,
    totalCents: (item.unitPriceCents + print) * item.quantity,
  };
}

/**
 * Print type names for the invoice: built-in names, overridden by the admin's list
 * (including hidden types, so older orders still show a name). Falls back to the
 * built-in names if the request fails.
 */
async function loadPrintTypeLabels(): Promise<Record<string, string>> {
  const labels: Record<string, string> = Object.fromEntries(PRINT_TYPES.map((t) => [t.id, t.label]));
  try {
    const res = await fetch("/api/print-types?all=1");
    if (res.ok) {
      const rows: { id: string; label: string }[] = await res.json();
      for (const r of rows) if (r?.id && r?.label) labels[r.id] = r.label;
    }
  } catch { /* keep built-in names */ }
  return labels;
}

export async function generateInvoicePDF(data: InvoiceData): Promise<void> {
  const [{ jsPDF }, printTypeLabels, fonts, company] = await Promise.all([
    import("jspdf"), loadPrintTypeLabels(), loadInvoiceFonts(), fetchCompany(),
  ]);
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  const date = data.createdAt ?? new Date();

  drawInvoice(doc, fonts, {
    title: data.number ? `Рахунок № ${data.number}` : "Комерційна пропозиція",
    date,
    supplier: invoiceSupplier(company),
    buyer: data.contact,
    rows: data.items.map((item) => {
      const { unitCents, listCents } = invoiceRow(item);
      const layers = (item.layers ?? []).map((l) => [
        `Друк: ${l.kind === "text" ? "текст, " : ""}${printTypeLabels[l.type] ?? l.type}`,
        l.sizeLabel,
        l.priceCents ? `${formatUah(l.priceCents)}/шт` : null,
      ].filter(Boolean).join(" · "));
      return {
        name: item.productName,
        details: [
          [item.size && `Розмір: ${item.size}`, item.color && `Колір: ${item.color}`, item.printAreaLabel && `Зона: ${item.printAreaLabel}`]
            .filter(Boolean).join(" · "),
          ...(layers.length || !item.printUrl ? layers : ["Друк: так"]),
        ].filter(Boolean),
        quantity: item.quantity,
        unitCents,
        listCents,
      };
    }),
    terms: ["Оплата: 50% передоплата, 50% після виробництва", "Термін виробництва: 7–14 робочих днів"],
    note: `${data.number ? "" : "Цей документ є комерційною пропозицією. "}Остаточна вартість може змінитися після узгодження деталей з менеджером.`,
    signature: Boolean(data.number),
  });

  doc.save(`udo-${data.number ? `invoice-${data.number}` : "offer"}-${date.toISOString().slice(0, 10)}.pdf`);
}
