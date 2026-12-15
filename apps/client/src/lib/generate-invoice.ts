/**
 * Price estimate PDF ("Розрахунок вартості") for the order step and the cabinet.
 *
 * Prices are taken as computed by the cart, never recalculated here:
 *   unitPriceCents  final product price per piece (discount already applied)
 *   basePriceCents  list price per piece, only to show the discount
 *   printCostCents  print cost per piece
 * Row total = (unit + print) × quantity, the same formula as the cart and the order.
 *
 * Look and feel follows the storefront: Geist (static instances of the site's variable
 * font in /public/fonts), ink text on white, brand blue for the logo and the total only,
 * hairline rules instead of filled bars. Text comes from the "invoice" messages.
 */

export interface InvoiceLayer {
  type: string;
  sizeLabel?: string;
  sizeMinCm?: number;
  sizeMaxCm?: number;
  kind?: string;
}

export interface InvoiceItem {
  productName: string;
  productImage?: string;
  size: string;
  color: string;
  quantity: number;
  unitPriceCents: number;
  basePriceCents?: number;
  printCostCents?: number;
  layers?: InvoiceLayer[];
}

export interface InvoiceLabels {
  title: string;
  reference: string;
  date: string;
  customer: string;
  seller: string;
  sellerName: string;
  sellerAddress: string;
  colItem: string;
  colQty: string;
  colUnit: string;
  colTotal: string;
  size: string;
  color: string;
  textLayer: string;
  methods: Record<string, string>;
  discount: string;
  subtotal: string;
  discountTotal: string;
  total: string;
  vat: string;
  notesTitle: string;
  notes: string[];
  page: (n: number, total: number) => string;
  fileName: string;
}

export interface InvoiceData {
  items: InvoiceItem[];
  contact: { name: string; email: string; phone: string; company?: string };
  locale: string;
  labels: InvoiceLabels;
  createdAt?: Date;
  /** Order id or another stable reference; a date-based one is made when absent. */
  reference?: string;
}

type RGB = [number, number, number];
// Storefront tokens (globals.css, oklch → sRGB).
const INK: RGB = [9, 13, 20];
const MUTED: RGB = [82, 88, 98];
const BORDER: RGB = [214, 219, 227];
const SURFACE: RGB = [236, 241, 247];
const BRAND: RGB = [52, 69, 215];
const SUCCESS: RGB = [19, 119, 56];

const PAGE_W = 210;
const PAGE_H = 297;
const M = 16;
const CW = PAGE_W - M * 2;
const FOOTER_H = 16;
const BOTTOM = PAGE_H - FOOTER_H - 6;

const COL = {
  idx: M,
  thumb: M + 7,
  text: M + 24,
  textW: 86,
  qty: M + 124,
  unit: M + 152,
  total: M + CW,
};

const SITE = "u-do-craft.store";
const EMAIL = "info@udocraft.com";

// ── Loaders ───────────────────────────────────────────────────────────────

async function fontBase64(path: string): Promise<string> {
  const buf = new Uint8Array(await (await fetch(path)).arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** Any image format → JPEG data URL on white (jsPDF has no WebP; transparent PNGs turn black). */
async function imageAsJpeg(url: string, px = 240): Promise<string | null> {
  try {
    const blob = await (await fetch(url)).blob();
    const bitmap = await createImageBitmap(blob);
    const scale = Math.min(1, px / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85);
  } catch {
    return null;
  }
}

const LOGO_PATHS = [
  "M0 0H87.2727V109.091H109.091V0H196.364V141.818C196.364 204.545 152.406 240 98.1818 240C43.9575 240 0 201.818 0 141.818V0Z",
  "M278.182 70.9091C278.182 88.9841 263.529 103.636 245.454 103.636C227.379 103.636 212.727 88.9841 212.727 70.9091C212.727 52.8343 227.379 38.1818 245.454 38.1818C263.529 38.1818 278.182 52.8343 278.182 70.9091Z",
  "M278.182 169.091C278.182 187.166 263.529 201.818 245.454 201.818C227.379 201.818 212.727 187.166 212.727 169.091C212.727 151.016 227.379 136.364 245.454 136.364C263.529 136.364 278.182 151.016 278.182 169.091Z",
  "M403.636 109.091H294.545V0H402.424C479.091 0 522.424 53.7258 522.424 120C522.424 186.274 475.758 240 402.424 240H294.545V130.909H403.636V109.091Z",
  "M778.786 120.244C778.786 182.841 730.861 234.244 669.695 239.756V131.154H647.878V239.756C586.717 234.244 538.788 182.841 538.788 120.244C538.788 53.9703 592.513 0.244446 658.788 0.244446C725.059 0.244446 778.786 53.9703 778.786 120.244Z",
];

function logoPng(rgb: RGB): Promise<string> {
  const fill = `rgb(${rgb.join(",")})`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1560" height="480" viewBox="0 0 780 240">${LOGO_PATHS.map((d) => `<path d="${d}" fill="${fill}"/>`).join("")}</svg>`;
  return new Promise((resolve) => {
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = 1560;
      c.height = 480;
      c.getContext("2d")!.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/png"));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve("");
    };
    img.src = url;
  });
}

// ── Helpers ───────────────────────────────────────────────────────────────

/** Geist has no narrow/no-break spaces; locale number formats use them as group separators. */
const plain = (s: string) => s.replace(/[  ]/g, " ");

function money(cents: number, locale: string): string {
  const n = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100);
  return plain(`${n} ₴`);
}

function makeReference(date: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `UDC-${String(date.getFullYear()).slice(2)}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}`;
}

function layerLine(l: InvoiceLayer, labels: InvoiceLabels): string {
  const method = labels.methods[l.type] ?? l.type.toUpperCase();
  const parts = [l.kind === "text" ? `${labels.textLayer} · ${method}` : method];
  if (l.sizeLabel) parts.push(l.sizeLabel);
  if (l.sizeMinCm && l.sizeMaxCm) parts.push(`${l.sizeMinCm}–${l.sizeMaxCm} cm`);
  return parts.join(" · ");
}

// ── Main ──────────────────────────────────────────────────────────────────

/** Builds the PDF and returns it with its file name. */
export async function buildInvoicePDF(data: InvoiceData): Promise<{ blob: Blob; fileName: string }> {
  const { jsPDF } = await import("jspdf");
  const { labels, locale } = data;
  const createdAt = data.createdAt ?? new Date();
  const reference = data.reference ?? makeReference(createdAt);

  const [regular, semibold, logo, thumbs] = await Promise.all([
    fontBase64("/fonts/geist-regular.ttf"),
    fontBase64("/fonts/geist-semibold.ttf"),
    logoPng(BRAND),
    Promise.all(data.items.map((i) => (i.productImage ? imageAsJpeg(i.productImage) : Promise.resolve(null)))),
  ]);

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  doc.addFileToVFS("Geist-Regular.ttf", regular);
  doc.addFont("Geist-Regular.ttf", "Geist", "normal");
  doc.addFileToVFS("Geist-SemiBold.ttf", semibold);
  doc.addFont("Geist-SemiBold.ttf", "Geist", "bold");
  doc.setProperties({ title: `${labels.title} ${reference}`, author: "U:DO CRAFT", creator: SITE });

  const style = (size: number, color: RGB = INK, weight: "normal" | "bold" = "normal") => {
    doc.setFont("Geist", weight);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const rule = (y: number, color: RGB = BORDER, width = 0.2) => {
    doc.setDrawColor(...color);
    doc.setLineWidth(width);
    doc.line(M, y, M + CW, y);
  };
  const dateText = plain(createdAt.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" }));

  // ── Page header ─────────────────────────────────────────────────────────
  const drawHeader = (first: boolean): number => {
    if (logo) doc.addImage(logo, "PNG", M, first ? 16 : 12, first ? 30 : 20, first ? 9.23 : 6.15);
    if (first) {
      style(18, INK, "bold");
      doc.text(labels.title, PAGE_W - M, 21, { align: "right" });
      style(8.5, MUTED);
      doc.text(`${labels.reference} ${reference}`, PAGE_W - M, 27, { align: "right" });
      doc.text(`${labels.date} ${dateText}`, PAGE_W - M, 31.5, { align: "right" });
      rule(38);
      return 46;
    }
    style(8.5, MUTED);
    doc.text(`${labels.title} · ${reference}`, PAGE_W - M, 16.5, { align: "right" });
    rule(22);
    return 30;
  };

  const drawTableHeader = (y: number): number => {
    style(7.5, MUTED, "bold");
    doc.text(labels.colItem.toUpperCase(), COL.idx, y);
    doc.text(labels.colQty.toUpperCase(), COL.qty, y, { align: "right" });
    doc.text(labels.colUnit.toUpperCase(), COL.unit, y, { align: "right" });
    doc.text(labels.colTotal.toUpperCase(), COL.total, y, { align: "right" });
    rule(y + 2.5, INK, 0.3);
    return y + 8;
  };

  let y = drawHeader(true);

  // ── Parties ─────────────────────────────────────────────────────────────
  const colW = CW / 2 - 6;
  const party = (x: number, title: string, lines: string[]) => {
    style(7.5, MUTED, "bold");
    doc.text(title.toUpperCase(), x, y);
    let ly = y + 6;
    lines.forEach((line, i) => {
      style(i === 0 ? 10 : 8.5, i === 0 ? INK : MUTED, i === 0 ? "bold" : "normal");
      const wrapped = doc.splitTextToSize(line, colW) as string[];
      doc.text(wrapped, x, ly);
      ly += wrapped.length * (i === 0 ? 5 : 4.3);
    });
    return ly;
  };
  const customerLines = [
    data.contact.company || data.contact.name,
    data.contact.company ? data.contact.name : null,
    data.contact.email,
    data.contact.phone,
  ].filter((s): s is string => !!s && s.trim() !== "");
  const yA = party(M, labels.customer, customerLines);
  const yB = party(M + CW / 2 + 6, labels.seller, ["U:DO CRAFT", labels.sellerName, labels.sellerAddress, EMAIL, SITE]);
  y = Math.max(yA, yB) + 8;

  // ── Items ───────────────────────────────────────────────────────────────
  y = drawTableHeader(y);

  let subtotal = 0;
  let total = 0;

  data.items.forEach((item, i) => {
    const print = item.printCostCents ?? 0;
    const unitAll = item.unitPriceCents + print;
    const base = item.basePriceCents && item.basePriceCents > item.unitPriceCents ? item.basePriceCents : item.unitPriceCents;
    const rowTotal = unitAll * item.quantity;
    subtotal += (base + print) * item.quantity;
    total += rowTotal;
    const discountPct = base > item.unitPriceCents ? Math.round((1 - item.unitPriceCents / base) * 100) : 0;

    doc.setFont("Geist", "bold");
    doc.setFontSize(9.5);
    const nameLines = (doc.splitTextToSize(item.productName, COL.textW) as string[]).slice(0, 2);
    const meta = [item.size && `${labels.size}: ${item.size}`, item.color && `${labels.color}: ${item.color}`].filter(Boolean).join(" · ");
    const layers = (item.layers ?? []).map((l) => layerLine(l, labels));
    const textH = nameLines.length * 4.6 + (meta ? 4.4 : 0) + layers.length * 4;
    const rowH = Math.max(18, textH + 6);

    if (y + rowH > BOTTOM) {
      doc.addPage();
      y = drawTableHeader(drawHeader(false));
    }

    style(8.5, MUTED);
    doc.text(String(i + 1), COL.idx, y + 4.5);

    const thumb = thumbs[i];
    if (thumb) {
      doc.setFillColor(...SURFACE);
      doc.roundedRect(COL.thumb, y, 14, 14, 1.5, 1.5, "F");
      doc.addImage(thumb, "JPEG", COL.thumb + 1, y + 1, 12, 12);
    }

    let ty = y + 4.5;
    style(9.5, INK, "bold");
    doc.text(nameLines, COL.text, ty);
    ty += nameLines.length * 4.6;
    if (meta) {
      style(8, MUTED);
      doc.text(meta, COL.text, ty);
      ty += 4.4;
    }
    style(7.5, MUTED);
    layers.forEach((line) => {
      doc.text(line, COL.text, ty);
      ty += 4;
    });

    style(9.5, INK);
    doc.text(String(item.quantity), COL.qty, y + 4.5, { align: "right" });
    doc.text(money(unitAll, locale), COL.unit, y + 4.5, { align: "right" });
    if (discountPct > 0) {
      style(7.5, SUCCESS);
      doc.text(labels.discount.replace("{pct}", String(discountPct)), COL.unit, y + 9, { align: "right" });
    }
    style(9.5, INK, "bold");
    doc.text(money(rowTotal, locale), COL.total, y + 4.5, { align: "right" });

    rule(y + rowH - 2);
    y += rowH + 2;
  });

  // ── Totals ──────────────────────────────────────────────────────────────
  const totalsH = (subtotal > total ? 20 : 8) + 16;
  if (y + totalsH > BOTTOM) {
    doc.addPage();
    y = drawHeader(false);
  }
  const labelX = M + CW - 70;
  y += 4;
  if (subtotal > total) {
    style(9, MUTED);
    doc.text(labels.subtotal, labelX, y);
    doc.text(money(subtotal, locale), COL.total, y, { align: "right" });
    y += 6;
    doc.setTextColor(...SUCCESS);
    doc.text(labels.discountTotal, labelX, y);
    doc.text(`−${money(subtotal - total, locale)}`, COL.total, y, { align: "right" });
    y += 4;
  }
  doc.setDrawColor(...INK);
  doc.setLineWidth(0.3);
  doc.line(labelX, y, M + CW, y);
  y += 8;
  style(11, INK, "bold");
  doc.text(labels.total, labelX, y);
  style(15, BRAND, "bold");
  doc.text(money(total, locale), COL.total, y + 0.5, { align: "right" });
  y += 5.5;
  style(7.5, MUTED);
  doc.text(labels.vat, COL.total, y, { align: "right" });
  y += 12;

  // ── Notes ───────────────────────────────────────────────────────────────
  style(8, MUTED);
  const noteLines = labels.notes.flatMap((n) => doc.splitTextToSize(`•  ${n}`, CW - 10) as string[]);
  const notesH = 12 + noteLines.length * 4.2;
  if (y + notesH > BOTTOM) {
    doc.addPage();
    y = drawHeader(false);
  }
  doc.setFillColor(...SURFACE);
  doc.roundedRect(M, y, CW, notesH, 2, 2, "F");
  style(7.5, MUTED, "bold");
  doc.text(labels.notesTitle.toUpperCase(), M + 5, y + 7);
  style(8, MUTED);
  doc.text(noteLines, M + 5, y + 12.5);

  // ── Footer on every page ────────────────────────────────────────────────
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.2);
    doc.line(M, PAGE_H - FOOTER_H, M + CW, PAGE_H - FOOTER_H);
    style(7.5, MUTED);
    doc.text(`U:DO CRAFT  ·  ${SITE}  ·  ${EMAIL}`, M, PAGE_H - FOOTER_H + 6);
    doc.text(labels.page(p, pages), M + CW, PAGE_H - FOOTER_H + 6, { align: "right" });
  }

  return { blob: doc.output("blob"), fileName: `${labels.fileName}-${reference}.pdf` };
}

/** Builds the PDF and hands it to the visitor: a download on desktop, a new tab on phones. */
export async function generateInvoicePDF(data: InvoiceData): Promise<void> {
  const { blob, fileName } = await buildInvoicePDF(data);
  const url = URL.createObjectURL(blob);
  // Phones often block programmatic downloads; show the PDF in a tab there instead.
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) {
    window.open(url, "_blank");
  } else {
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
