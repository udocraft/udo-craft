"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import maplibre, { type Map as MapInstance, type Marker } from "maplibre-gl";
import type { MapLocation } from "@udo/shared/company";
import { MAP_ZOOM, mapCenter } from "@udo/shared/map-style";
import { MapPinMark } from "@udo/ui/components/map-pin";
import { loadMapStyle } from "./map-image";

const rounded = ({ lat, lng }: MapLocation): MapLocation => ({ lat: +lat.toFixed(6), lng: +lng.toFixed(6) });

/** The pin is moved by dragging it or by clicking the map. The coordinate fields next to it do the same from the keyboard. */
export default function MapPicker({ value, onChange, disabled }: { value: MapLocation; onChange: (next: MapLocation) => void; disabled: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapInstance | null>(null);
  const marker = useRef<Marker | null>(null);
  const [pin] = useState(() => document.createElement("div"));
  const [failed, setFailed] = useState(false);
  const latest = useRef({ value, onChange, disabled });
  latest.current = { value, onChange, disabled };

  useEffect(() => {
    let gone = false;
    loadMapStyle().then((style) => {
      if (gone || !box.current) return;
      const start = latest.current;
      const m = new maplibre.Map({ container: box.current, style, center: mapCenter(start.value), zoom: MAP_ZOOM, cooperativeGestures: true });
      m.addControl(new maplibre.NavigationControl({ showCompass: false }));
      const mk = new maplibre.Marker({ element: pin, anchor: "bottom", draggable: !start.disabled }).setLngLat(mapCenter(start.value)).addTo(m);
      mk.on("dragend", () => latest.current.onChange(rounded(mk.getLngLat())));
      m.on("click", (e) => { if (!latest.current.disabled) latest.current.onChange(rounded(e.lngLat)); });
      map.current = m;
      marker.current = mk;
    }).catch(() => { if (!gone) setFailed(true); });
    return () => {
      gone = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
  }, [pin]);

  useEffect(() => {
    if (!map.current || !marker.current) return;
    const place = mapCenter(value);
    marker.current.setLngLat(place);
    if (!map.current.getBounds().contains(place)) map.current.easeTo({ center: place });
  }, [value]);

  if (failed) return <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Карта не завантажилася. Перевірте зʼєднання й оновіть сторінку.</p>;
  return (
    <>
      <div ref={box} role="group" aria-label="Карта з міткою" className="h-72 w-full overflow-hidden rounded-xl border border-border bg-muted" />
      {createPortal(<MapPinMark className={`h-14 w-auto drop-shadow-md ${disabled ? "" : "cursor-grab"}`} />, pin)}
    </>
  );
}
