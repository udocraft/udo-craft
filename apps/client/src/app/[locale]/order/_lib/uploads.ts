import type { PrintLayer } from "@udo/shared";

/** Pictures are a few hundred KB each and the host refuses bodies over 4.5 MB. */
const FILES_PER_REQUEST = 5;

/** Long side of a vector print turned into pixels: about 30 cm at 300 dpi. */
const VECTOR_PX = 3600;

/** The storage takes no SVG files, so a vector print is stored as a large PNG. */
async function vectorToPng(svg: Blob): Promise<Blob> {
  const url = URL.createObjectURL(svg);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const width = image.naturalWidth || 1;
    const height = image.naturalHeight || 1;
    const scale = VECTOR_PX / Math.max(width, height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob((png) => (png ? resolve(png) : reject(new Error("empty"))), "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Uploads files in as few requests as possible: the endpoint allows ten a minute. */
export async function uploadFiles(files: File[]): Promise<string[] | null> {
  const urls: string[] = [];
  for (let i = 0; i < files.length; i += FILES_PER_REQUEST) {
    const batch = files.slice(i, i + FILES_PER_REQUEST);
    const form = new FormData();
    batch.forEach((file) => form.append("files", file));
    try {
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const uploaded: unknown = res.ok ? (await res.json()).urls : null;
      if (!Array.isArray(uploaded) || uploaded.length !== batch.length) return null;
      urls.push(...uploaded);
    } catch {
      return null;
    }
  }
  return urls;
}

/** Prints whose file is not stored yet. Checkout can only send prints that are. */
export function layersToUpload(layers: readonly PrintLayer[]): PrintLayer[] {
  return layers.filter((l) => l.kind !== "text" && !l.uploadedUrl);
}

/**
 * Stores the files that are still missing: a first upload that failed, or a print that was copied,
 * recoloured or redrawn after its upload. Returns the new addresses by layer id, or null.
 */
export async function uploadLayers(layers: readonly PrintLayer[]): Promise<Record<string, string> | null> {
  const files: File[] = [];
  for (const layer of layers) {
    try {
      // The address always shows the latest version; `file` can be the one before an edit.
      const blob = await (await fetch(layer.url)).blob();
      const name = layer.file?.name || "print.png";
      const type = blob.type || layer.file?.type || "image/png";
      if (type.startsWith("image/svg")) files.push(new File([await vectorToPng(blob)], name.replace(/\.svg$/i, "") + ".png", { type: "image/png" }));
      else files.push(new File([blob], name, { type }));
    } catch {
      return null;
    }
  }
  const urls: string[] = [];
  // Print files can be large, so one at a time.
  for (const file of files) {
    const uploaded = await uploadFiles([file]);
    if (!uploaded) return null;
    urls.push(uploaded[0]);
  }
  return Object.fromEntries(layers.map((layer, i) => [layer.id, urls[i]]));
}
