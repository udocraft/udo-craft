import Image from "next/image";
import { MapPinMark } from "@udo/ui/components/map-pin";
import type { SiteContacts } from "@/lib/contacts";

const credit = "underline-offset-2 hover:underline focus-visible:underline focus-visible:outline-none";

/**
 * A picture of the map with the U:DO pin over its centre; opens directions in Google Maps.
 * The picture is made once in the admin, so visitors load no map code and no third party sees them.
 */
export function MapPreview({ contacts, label, className }: { contacts: Pick<SiteContacts, "mapImage" | "directionsUrl">; label: string; className?: string }) {
  return (
    <div className={`group relative overflow-hidden rounded-2xl border border-border ${className ?? ""}`}>
      <a
        href={contacts.directionsUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label}
        className="absolute inset-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {/* Already small and WebP, so it is served as stored. */}
        <Image src={contacts.mapImage} alt="" fill unoptimized className="object-cover" />
        {/* The tip of the pin is the exact centre. */}
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full">
          <MapPinMark className="h-14 w-auto origin-bottom drop-shadow-md transition-transform duration-base ease-out group-hover:-translate-y-1 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:transform-none" />
        </span>
      </a>
      {/* Required by the map data licences. Dark on light: the picture is always light. */}
      <p className="absolute bottom-0 right-0 rounded-tl-lg bg-white/85 px-2 py-0.5 text-xs text-ink/75">
        <a className={credit} href="https://openfreemap.org" target="_blank" rel="noopener noreferrer">OpenFreeMap</a>{" "}
        <a className={credit} href="https://www.openmaptiles.org/" target="_blank" rel="noopener noreferrer">© OpenMapTiles</a>{" "}
        <a className={credit} href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>
      </p>
    </div>
  );
}
