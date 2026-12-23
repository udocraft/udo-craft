import { parseImageUrl } from "../print-types/_shared";

type SizeInfo = { description?: string; description_en?: string; image_url?: string | null };

/**
 * The optional text and photo of a print size. Only the fields that were sent are returned,
 * so price edits also work before the columns exist.
 */
export function sizeInfo(body: Record<string, unknown>): { data: SizeInfo } | { error: string } {
  const data: SizeInfo = {};
  if (body.description !== undefined) data.description = String(body.description).trim().slice(0, 200);
  if (body.description_en !== undefined) data.description_en = String(body.description_en).trim().slice(0, 200);
  if (body.image_url !== undefined) {
    const url = parseImageUrl(body.image_url);
    if (url === undefined) return { error: "Некоректне посилання на фото" };
    data.image_url = url;
  }
  return { data };
}
