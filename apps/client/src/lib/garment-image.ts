import { getCustomizableImages, resolveProductImages, type ProductImage } from "@udo/shared/product-images";

/** Widths Next's image optimizer accepts (default deviceSizes and imageSizes). */
type OptimizedWidth = 128 | 384 | 640 | 828 | 1200 | 1920;

/**
 * Same-origin, resized copy of a garment photo.
 *
 * Product photos can be 10 MB and more, which is over the limit of /api/proxy-image and far
 * more than the editor shows. The optimizer answers from our own origin, so drawing the result
 * on the canvas does not taint it and the mockup can still be exported.
 */
export function garmentImageUrl(url: string, width: OptimizedWidth = 1200): string {
  if (!url || url.startsWith("blob:") || url.startsWith("data:")) return url;
  return `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=75`;
}

/** URLs to try in order: the resized copy, then the original through our proxy. */
export function garmentImageSources(url: string): string[] {
  if (!url) return [];
  const resized = garmentImageUrl(url);
  if (resized === url) return [url];
  return [resized, url.startsWith("http") ? `/api/proxy-image?url=${encodeURIComponent(url)}` : url];
}

/** Photos of the garment by side: those of the chosen colour, or of the product if it has none. */
export function garmentSides(
  product: { images?: Record<string, string> | null; product_images?: ProductImage[] | null },
  variantImages?: Record<string, string> | null,
): Record<string, string> {
  if (variantImages && Object.keys(variantImages).length > 0) return variantImages;
  return getCustomizableImages(resolveProductImages(product.product_images, product.images));
}

/** Photo behind a side; sides without one use the front. */
export function sidePhoto(sides: Record<string, string>, side: string): string | undefined {
  return sides[side] || sides.front || Object.values(sides)[0];
}
