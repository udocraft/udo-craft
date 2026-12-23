import { garmentImageSources } from "@/lib/garment-image";

/** Same space as the editor canvas, where print positions are stored. */
const SIZE = 520;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

async function loadFirst(sources: string[]): Promise<HTMLImageElement | null> {
  for (const src of sources) {
    const image = await loadImage(src);
    if (image) return image;
  }
  return null;
}

/**
 * Picture of a garment with the prints on it. The prints are captured once per side and can be put
 * on every colour, so a colour does not have to be on screen to get its own picture. Without a photo
 * the garment's colour is the background.
 */
export async function composeMockup(photoUrl: string | undefined, prints: string, garmentColor?: string): Promise<string> {
  const [garment, overlay] = await Promise.all([
    photoUrl ? loadFirst(garmentImageSources(photoUrl)) : null,
    prints ? loadImage(prints) : null,
  ]);
  if (!garment && !overlay) return "";
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext("2d");
  if (!context) return "";
  if (!garment && garmentColor) {
    context.fillStyle = garmentColor;
    context.fillRect(0, 0, SIZE, SIZE);
  }
  if (garment) {
    // Placed the way ProductCanvas places it: fitted, from the top left corner.
    const scale = Math.min(SIZE / garment.width, SIZE / garment.height);
    context.drawImage(garment, 0, 0, garment.width * scale, garment.height * scale);
  }
  if (overlay) context.drawImage(overlay, 0, 0, SIZE, SIZE);
  return canvas.toDataURL("image/png");
}
