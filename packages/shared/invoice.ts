/**
 * The invoice layout, shared by the storefront and the admin.
 *
 * Text and lines only: product photos and mockups used to be embedded at their
 * original resolution, which made a single invoice tens of megabytes.
 */

/** The part of jsPDF the layout uses, so this package does not depend on it. */
export interface InvoicePdf {
  addFileToVFS(name: string, base64: string): unknown;
  addFont(file: string, family: string, style: string): unknown;
  setFont(family: string, style: string): unknown;
  setFontSize(size: number): unknown;
  setTextColor(r: number, g: number, b: number): unknown;
  setDrawColor(r: number, g: number, b: number): unknown;
  setFillColor(r: number, g: number, b: number): unknown;
  setLineWidth(width: number): unknown;
  line(x1: number, y1: number, x2: number, y2: number): unknown;
  path(ops: { op: string; c: number[] }[]): unknown;
  fill(): unknown;
  text(text: string | string[], x: number, y: number, options?: { align?: "left" | "center" | "right" }): unknown;
  splitTextToSize(text: string, width: number): string[];
  addPage(): unknown;
  setPage(page: number): unknown;
  getNumberOfPages(): number;
}

export interface InvoiceDocumentRow {
  name: string;
  /** Small lines under the name: size, colour, print. */
  details: string[];
  quantity: number;
  /** Final price per unit. */
  unitCents: number;
  /** Price per unit before the discount; shown only when it is higher. */
  listCents?: number;
}

export interface InvoiceDocument {
  title: string;
  date: Date;
  buyer: { name: string; email: string; phone?: string; company?: string; edrpou?: string };
  rows: InvoiceDocumentRow[];
  /** Payment and production terms. */
  terms?: string[];
  note?: string;
  /** Signature line, for an invoice but not for an offer. */
  signature?: boolean;
}

/** Printed as they are; a detail that is not known is left out, never shown as a blank or a sample. */
const SUPPLIER_LINES = ["ФОП Удовик Марина Григорівна", "79000, м. Львів, вул. Джерельна, 69"];

export function formatUah(cents: number): string {
  const [whole, rest] = (cents / 100).toFixed(2).split(".");
  return `${whole.replace(/\B(?=(\d{3})+$)/g, " ")},${rest} ₴`;
}

// ── Amount in words ────────────────────────────────────────────────────────
const UNITS = ["", "один", "два", "три", "чотири", "п'ять", "шість", "сім", "вісім", "дев'ять", "десять", "одинадцять",
  "дванадцять", "тринадцять", "чотирнадцять", "п'ятнадцять", "шістнадцять", "сімнадцять", "вісімнадцять", "дев'ятнадцять"];
const TENS = ["", "", "двадцять", "тридцять", "сорок", "п'ятдесят", "шістдесят", "сімдесят", "вісімдесят", "дев'яносто"];
const HUNDREDS = ["", "сто", "двісті", "триста", "чотириста", "п'ятсот", "шістсот", "сімсот", "вісімсот", "дев'ятсот"];

type Forms = [one: string, few: string, many: string];

function plural(n: number, [one, few, many]: Forms): string {
  if (n % 100 >= 11 && n % 100 <= 14) return many;
  if (n % 10 === 1) return one;
  return n % 10 >= 2 && n % 10 <= 4 ? few : many;
}

function groupInWords(n: number, feminine: boolean): string[] {
  const rest = n % 100;
  const unit = rest < 20 ? rest : rest % 10;
  const unitWord = feminine && unit === 1 ? "одна" : feminine && unit === 2 ? "дві" : UNITS[unit];
  return [HUNDREDS[Math.floor(n / 100)], rest < 20 ? "" : TENS[Math.floor(rest / 10)], unitWord].filter(Boolean);
}

/** 125050 → "Одна тисяча двісті п'ятдесят гривень 50 копійок". */
export function amountInWords(cents: number): string {
  const total = Math.round(cents);
  const uah = Math.floor(total / 100);
  const kop = total % 100;
  const millions = Math.floor(uah / 1_000_000);
  const thousands = Math.floor(uah / 1000) % 1000;
  const words = [
    ...(millions ? [...groupInWords(millions, false), plural(millions, ["мільйон", "мільйони", "мільйонів"])] : []),
    ...(thousands ? [...groupInWords(thousands, true), plural(thousands, ["тисяча", "тисячі", "тисяч"])] : []),
    ...(uah ? groupInWords(uah % 1000, true) : ["нуль"]),
    plural(uah, ["гривня", "гривні", "гривень"]),
    String(kop).padStart(2, "0"),
    plural(kop, ["копійка", "копійки", "копійок"]),
  ].join(" ");
  return words[0].toUpperCase() + words.slice(1);
}

// ── Logo, drawn as vector shapes in a 780 × 240 box ────────────────────────
const LOGO: [op: "m" | "l" | "c" | "h", ...c: number[]][] = [
  ["m", 0, 0], ["l", 87.27, 0], ["l", 87.27, 109.09], ["l", 109.09, 109.09], ["l", 109.09, 0], ["l", 196.36, 0], ["l", 196.36, 141.82],
  ["c", 196.36, 204.55, 152.41, 240, 98.18, 240], ["c", 43.96, 240, 0, 201.82, 0, 141.82], ["h"],
  ["m", 278.18, 70.91], ["c", 278.18, 88.98, 263.53, 103.64, 245.45, 103.64], ["c", 227.38, 103.64, 212.73, 88.98, 212.73, 70.91],
  ["c", 212.73, 52.83, 227.38, 38.18, 245.45, 38.18], ["c", 263.53, 38.18, 278.18, 52.83, 278.18, 70.91], ["h"],
  ["m", 278.18, 169.09], ["c", 278.18, 187.17, 263.53, 201.82, 245.45, 201.82], ["c", 227.38, 201.82, 212.73, 187.17, 212.73, 169.09],
  ["c", 212.73, 151.02, 227.38, 136.36, 245.45, 136.36], ["c", 263.53, 136.36, 278.18, 151.02, 278.18, 169.09], ["h"],
  ["m", 403.64, 109.09], ["l", 294.55, 109.09], ["l", 294.55, 0], ["l", 402.42, 0], ["c", 479.09, 0, 522.42, 53.73, 522.42, 120],
  ["c", 522.42, 186.27, 475.76, 240, 402.42, 240], ["l", 294.55, 240], ["l", 294.55, 130.91], ["l", 403.64, 130.91], ["h"],
  ["m", 778.79, 120.24], ["c", 778.79, 182.84, 730.86, 234.24, 669.7, 239.76], ["l", 669.7, 131.15], ["l", 647.88, 131.15], ["l", 647.88, 239.76],
  ["c", 586.72, 234.24, 538.79, 182.84, 538.79, 120.24], ["c", 538.79, 53.97, 592.51, 0.24, 658.79, 0.24], ["c", 725.06, 0.24, 778.79, 53.97, 778.79, 120.24], ["h"],
];

// ── Fonts ──────────────────────────────────────────────────────────────────
async function fontBase64(path: string): Promise<string> {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Invoice font ${path}: ${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

/** Both apps serve Cousine from /public/fonts. */
export async function loadInvoiceFonts(): Promise<{ regular: string; bold: string }> {
  const [regular, bold] = await Promise.all([fontBase64("/fonts/cousine-regular.ttf"), fontBase64("/fonts/cousine-bold.ttf")]);
  return { regular, bold };
}

// ── Layout ─────────────────────────────────────────────────────────────────
const LEFT = 18;
const RIGHT = 192;
const TOP = 18;
const BOTTOM = 279;
const COL = { name: LEFT + 9, nameWidth: 80, qty: LEFT + 104, price: LEFT + 138, sum: RIGHT };

/** Draws an A4 invoice. The document must be created with `unit: "mm"` and `compress: true`. */
export function drawInvoice(doc: InvoicePdf, fonts: { regular: string; bold: string }, data: InvoiceDocument): void {
  doc.addFileToVFS("Cousine-Regular.ttf", fonts.regular);
  doc.addFont("Cousine-Regular.ttf", "Cousine", "normal");
  doc.addFileToVFS("Cousine-Bold.ttf", fonts.bold);
  doc.addFont("Cousine-Bold.ttf", "Cousine", "bold");

  const style = (size: number, weight: "normal" | "bold" = "normal", muted = false) => {
    doc.setFont("Cousine", weight);
    doc.setFontSize(size);
    if (muted) doc.setTextColor(110, 110, 118);
    else doc.setTextColor(18, 18, 22);
  };
  const rule = (atY: number, strong = false) => {
    if (strong) doc.setDrawColor(18, 18, 22);
    else doc.setDrawColor(215, 215, 220);
    doc.setLineWidth(strong ? 0.3 : 0.15);
    doc.line(LEFT, atY, RIGHT, atY);
  };
  /** Writes wrapped lines and returns the y below them. */
  const block = (lines: string[], x: number, startY: number, width: number, lineHeight: number) => {
    const wrapped = lines.flatMap((line) => doc.splitTextToSize(line, width));
    wrapped.forEach((line, i) => doc.text(line, x, startY + i * lineHeight));
    return startY + wrapped.length * lineHeight;
  };

  // Header
  const scale = 24 / 780;
  doc.setFillColor(27, 24, 172);
  doc.path(LOGO.map(([op, ...c]) => ({ op, c: c.map((v, i) => v * scale + (i % 2 ? TOP : LEFT)) })));
  doc.fill();

  style(13, "bold");
  doc.text(data.title, RIGHT, TOP + 4, { align: "right" });
  style(8.5, "normal", true);
  const date = data.date.toLocaleDateString("uk-UA", { day: "numeric", month: "long", year: "numeric" });
  doc.text(`від ${date}`, RIGHT, TOP + 9.5, { align: "right" });

  // Parties
  let y = TOP + 24;
  const half = (RIGHT - LEFT) / 2;
  style(7.5, "normal", true);
  doc.text("Постачальник", LEFT, y);
  doc.text("Покупець", LEFT + half, y);

  const { buyer } = data;
  const party = (lines: string[], x: number) => {
    style(9, "bold");
    const below = block(lines.slice(0, 1), x, y + 5.5, half - 6, 4.6);
    style(8.5);
    return block(lines.slice(1), x, below, half - 6, 4.6);
  };
  const buyerLines = [
    buyer.company,
    buyer.edrpou && `ЄДРПОУ ${buyer.edrpou}`,
    buyer.name,
    buyer.phone,
    buyer.email,
  ].filter((line): line is string => Boolean(line));
  y = Math.max(party(SUPPLIER_LINES, LEFT), party(buyerLines, LEFT + half)) + 8;

  // Rows
  const tableHeader = () => {
    style(7.5, "normal", true);
    doc.text("№", LEFT, y);
    doc.text("Товар", COL.name, y);
    doc.text("К-сть", COL.qty, y, { align: "right" });
    doc.text("Ціна", COL.price, y, { align: "right" });
    doc.text("Сума", COL.sum, y, { align: "right" });
    rule(y + 2.5, true);
    y += 8;
  };
  /** Starts a new page when the next block would not fit. */
  const room = (height: number) => {
    if (y + height <= BOTTOM) return false;
    doc.addPage();
    y = TOP + 4;
    return true;
  };

  tableHeader();
  let total = 0;
  data.rows.forEach((row, i) => {
    const sum = row.unitCents * row.quantity;
    total += sum;
    const listCents = row.listCents ?? 0;

    style(9, "bold");
    const name = doc.splitTextToSize(row.name, COL.nameWidth);
    style(7.5);
    const details = [
      ...row.details,
      ...(listCents > row.unitCents ? [`Ціна без знижки ${formatUah(listCents)}, знижка ${formatUah(listCents - row.unitCents)}`] : []),
    ].flatMap((line) => doc.splitTextToSize(line, COL.nameWidth));

    if (room(name.length * 4.4 + details.length * 3.8 + 2)) tableHeader();

    style(8.5, "normal", true);
    doc.text(String(i + 1), LEFT, y);
    style(9, "bold");
    name.forEach((line, n) => doc.text(line, COL.name, y + n * 4.4));
    style(8.5);
    doc.text(String(row.quantity), COL.qty, y, { align: "right" });
    doc.text(formatUah(row.unitCents), COL.price, y, { align: "right" });
    doc.text(formatUah(sum), COL.sum, y, { align: "right" });
    y += name.length * 4.4;
    style(7.5, "normal", true);
    details.forEach((line, n) => doc.text(line, COL.name, y + n * 3.8));
    y += details.length * 3.8;
    rule(y);
    y += 6;
  });

  // Total, terms and signature stay together
  style(8.5);
  const words = doc.splitTextToSize(amountInWords(total), RIGHT - LEFT);
  const terms = (data.terms ?? []).flatMap((line) => doc.splitTextToSize(line, RIGHT - LEFT));
  style(7.5);
  const note = data.note ? doc.splitTextToSize(data.note, RIGHT - LEFT) : [];
  room(18 + words.length * 4.6 + (terms.length ? 9 + terms.length * 4.6 : 0) + (note.length ? 4 + note.length * 3.8 : 0) + (data.signature ? 16 : 0));

  y += 4;
  style(12, "bold");
  doc.text("До сплати, без ПДВ", LEFT, y);
  doc.text(formatUah(total), RIGHT, y, { align: "right" });
  y += 6.5;
  style(8.5);
  y = block(words, LEFT, y, RIGHT - LEFT, 4.6);

  if (terms.length) {
    y += 5;
    style(7.5, "normal", true);
    doc.text("Умови", LEFT, y);
    style(8.5);
    y = block(terms, LEFT, y + 5, RIGHT - LEFT, 4.6);
  }
  if (note.length) {
    y += 3;
    style(7.5, "normal", true);
    y = block(note, LEFT, y, RIGHT - LEFT, 3.8);
  }
  if (data.signature) {
    y += 12;
    style(8.5);
    doc.text("Постачальник", LEFT, y);
    doc.setDrawColor(18, 18, 22);
    doc.setLineWidth(0.2);
    doc.line(LEFT + 28, y + 0.5, LEFT + 78, y + 0.5);
    doc.text("Удовик М. Г.", LEFT + 82, y);
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; pages > 1 && page <= pages; page++) {
    doc.setPage(page);
    style(7.5, "normal", true);
    doc.text(`${page} / ${pages}`, RIGHT, BOTTOM + 8, { align: "right" });
  }
}
