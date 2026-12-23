import type { Map as MapInstance, StyleSpecification } from "maplibre-gl";
import type { MapLocation } from "@udo/shared/company";
import { brandMapStyle, MAP_IMAGE_SIZE, MAP_STYLE_URL, MAP_ZOOM, mapCenter, type MapStyle } from "@udo/shared/map-style";

let style: Promise<StyleSpecification> | null = null;

export function loadMapStyle(): Promise<StyleSpecification> {
  style ??= fetch(MAP_STYLE_URL)
    .then((res) => {
      if (!res.ok) throw new Error(`Map style: ${res.status}`);
      return res.json();
    })
    .then((json: MapStyle) => brandMapStyle(json) as unknown as StyleSpecification);
  style.catch(() => { style = null; });
  return style;
}

/** Draws the map around the place once, off screen, so that visitors load a small picture and no map code. */
export async function renderMapImage(location: MapLocation): Promise<Blob> {
  const [{ default: maplibre }, mapStyle] = await Promise.all([import("maplibre-gl"), loadMapStyle()]);
  const box = document.createElement("div");
  Object.assign(box.style, {
    position: "fixed", left: "-10000px", top: "0",
    width: `${MAP_IMAGE_SIZE.width}px`, height: `${MAP_IMAGE_SIZE.height}px`,
  });
  document.body.appendChild(box);
  let map: MapInstance | undefined;
  try {
    map = new maplibre.Map({
      container: box, style: mapStyle, center: mapCenter(location), zoom: MAP_ZOOM, pixelRatio: 2,
      interactive: false, attributionControl: false, fadeDuration: 0, canvasContextAttributes: { preserveDrawingBuffer: true },
    });
    const drawn = map;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Map picture timed out")), 20_000);
      drawn.once("idle", () => {
        clearTimeout(timer);
        // A tile that failed would leave a hole in the saved picture.
        if (drawn.areTilesLoaded()) resolve();
        else reject(new Error("Map tiles did not load"));
      });
    });
    return await new Promise<Blob>((resolve, reject) =>
      drawn.getCanvas().toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Map picture is empty"))), "image/webp", 0.85));
  } finally {
    map?.remove();
    box.remove();
  }
}
