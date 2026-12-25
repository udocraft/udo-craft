import { fetchCompany, invoiceSupplier } from "@udo/shared/company";
import { drawInvoice, loadInvoiceFonts } from "@udo/shared/invoice";

export interface InvoiceItem {
  productName: string;
  size: string;
  color: string;
  quantity: number;
  /** Final price per unit, discount and print included. */
  unitPriceCents: number;
  /** Price per unit before the volume discount. */
  listPriceCents?: number;
  printAreaLabel?: string;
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
  createdAt?: Date;
}

export async function generateInvoicePDF(data: InvoiceData): Promise<void> {
  const [{ jsPDF }, fonts, company] = await Promise.all([import("jspdf"), loadInvoiceFonts(), fetchCompany()]);
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  const date = data.createdAt ?? new Date();

  drawInvoice(doc, fonts, {
    title: "Рахунок-фактура",
    date,
    supplier: invoiceSupplier(company),
    buyer: data.contact,
    rows: data.items.map((item) => ({
      name: item.productName,
      details: [
        [item.size && `Розмір: ${item.size}`, item.color && `Колір: ${item.color}`, item.printAreaLabel && `Зона: ${item.printAreaLabel}`]
          .filter(Boolean).join(" · "),
      ].filter(Boolean),
      quantity: item.quantity,
      // Final price: the order builder has already applied the volume discount and
      // the print; discounting it again here double-counted.
      unitCents: Math.round(item.unitPriceCents),
      listCents: item.listPriceCents,
    })),
    note: "Фінальна ціна може бути скоригована після перевірки макетів менеджером.",
    signature: true,
  });

  doc.save(`invoice-${date.toISOString().slice(0, 10)}.pdf`);
}
