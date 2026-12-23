import type { MapLocation } from "./company";

/** Free OpenStreetMap tiles without a key. Loaded only in the admin; visitors get a stored picture. */
export const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
export const MAP_ZOOM = 16;
export const MAP_IMAGE_SIZE = { width: 800, height: 400 };

interface StyleLayer { id: string; type: string; "source-layer"?: string; paint?: Record<string, unknown>; layout?: Record<string, unknown> }
export interface MapStyle { layers: StyleLayer[]; [key: string]: unknown }

/** Repaints the base style in the U:DO blue. Hex, because the map library does not read oklch. */
export function brandMapStyle(style: MapStyle): MapStyle {
  const paint = (l: StyleLayer): Record<string, unknown> | null => {
    const source = l["source-layer"];
    if (l.type === "background") return { "background-color": "#eef1fd" };
    if (l.type === "symbol") return { "text-color": "#4a5180", "text-halo-color": "#ffffff", "text-halo-width": 1.4 };
    if (source === "water") return { "fill-color": "#b9c6fb" };
    if (source === "waterway" && l.type === "line") return { "line-color": "#b9c6fb" };
    if (source === "park" || l.id === "landcover_wood") return { "fill-color": "#dbe3fb", "fill-opacity": 0.9 };
    if (source === "landuse") return { "fill-color": "#e8ecfc" };
    if (source === "building") return { "fill-color": "#d9dffa", "fill-outline-color": "#c8d0f5" };
    if (l.type === "line" && l.id.startsWith("highway")) return { "line-color": l.id.endsWith("casing") ? "#c3ccf6" : "#ffffff" };
    if (l.type === "line" && l.id.startsWith("railway")) return { "line-color": "#c3ccf6" };
    return null;
  };
  // One name per street, as on its signs; the base style prints the Latin and the local one together.
  const layout = (l: StyleLayer) => (l.id.startsWith("highway-name") ? { layout: { ...l.layout, "text-field": ["get", "name"] } } : {});
  return { ...style, layers: style.layers.map((l) => ({ ...l, ...layout(l), paint: { ...l.paint, ...paint(l) } })) };
}

/** The tip of the pin marks the place, so it sits in the exact centre of the picture. */
export const mapCenter = ({ lat, lng }: MapLocation): [number, number] => [lng, lat];
