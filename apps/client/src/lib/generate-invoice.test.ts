import { readFileSync, writeFileSync } from "node:fs";
import { DEFAULT_COMPANY, invoiceSupplier } from "@udo/shared/company";
import { amountInWords, drawInvoice } from "@udo/shared/invoice";
import { jsPDF } from "jspdf";
import { describe, expect, it } from "vitest";
import { invoiceRow } from "./generate-invoice";

describe("invoiceRow", () => {
  it("charges what the order charges: the discount once, the print for every unit", () => {
    expect(invoiceRow({ quantity: 10, listPriceCents: 40000, unitPriceCents: 38000, printCostCents: 15000 }))
      .toEqual({ unitCents: 53000, listCents: 55000, discountPct: 5, totalCents: 530000 });
  });
  it("shows no discount when the list price is unknown", () => {
    expect(invoiceRow({ quantity: 50, unitPriceCents: 35200 })).toMatchObject({ discountPct: 0, totalCents: 1760000 });
  });
});

describe("amountInWords", () => {
  it.each([
    [0, "Нуль гривень 00 копійок"],
    [100, "Одна гривня 00 копійок"],
    [125050, "Одна тисяча двісті п'ятдесят гривень 50 копійок"],
    [1201101, "Дванадцять тисяч одинадцять гривень 01 копійка"],
    [2200203, "Двадцять дві тисячі дві гривні 03 копійки"],
    [100000000, "Один мільйон гривень 00 копійок"],
  ])("%i", (cents, words) => expect(amountInWords(cents)).toBe(words));
});

describe("drawInvoice", () => {
  const font = (name: string) => readFileSync(`${__dirname}/../../public/fonts/cousine-${name}.ttf`).toString("base64");
  const render = (count: number) => {
    const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
    drawInvoice(doc, { regular: font("regular"), bold: font("bold") }, {
      title: "Рахунок № A1B2C3D4",
      date: new Date("2026-12-23T12:00:00Z"),
      supplier: invoiceSupplier(DEFAULT_COMPANY),
      buyer: { company: "ТОВ «Дуже Довга Назва Компанії для Перевірки Переносу Рядка»", edrpou: "12345678", name: "Тест Тестовий", email: "test@example.com", phone: "+380 00 000 00 00" },
      rows: Array.from({ length: count }, (_, i) => ({
        name: i % 2 ? "Худі з довгою назвою, щільний трикотаж з начосом 360 г/м²" : "Футболка базова",
        details: ["Розмір: L · Колір: Чорний", "Друк: DTF · A4 · 150,00 ₴/шт"],
        quantity: 25, unitCents: 53000, listCents: 55000,
      })),
      terms: ["Оплата: 50% передоплата, 50% після виробництва", "Термін виробництва: 7–14 робочих днів"],
      note: "Остаточна вартість може змінитися після узгодження деталей з менеджером.",
      signature: true,
    });
    if (process.env.INVOICE_OUT) writeFileSync(`${process.env.INVOICE_OUT}/invoice-${count}.pdf`, Buffer.from(doc.output("arraybuffer")));
    return doc;
  };

  it("stays small: no pictures, compressed", () => {
    expect(render(3).output("arraybuffer").byteLength).toBeLessThan(200_000);
  });
  it("continues on a new page when the rows do not fit", () => {
    expect(render(40).getNumberOfPages()).toBeGreaterThan(1);
  });
});
