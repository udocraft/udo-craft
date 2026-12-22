interface PrintSizeRow { size_label: string; size_min_cm: number; size_max_cm: number }

/** The price tier for a print of this size on the canvas; null when it cannot be told. */
export function closestPrintSize<T extends PrintSizeRow>(rows: T[], sizePx: number, pxPerMm: number): T | null {
  if (rows.length === 0 || !(sizePx > 0) || !(pxPerMm > 0)) return null;
  const cm = sizePx / (pxPerMm * 10);
  const distance = (row: T) => Math.abs((row.size_min_cm + row.size_max_cm) / 2 - cm);
  return rows.reduce((best, row) => (distance(row) < distance(best) ? row : best));
}
