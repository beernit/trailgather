"use client";

import { useEffect, useRef } from "react";

/**
 * Leaflet map (OpenStreetMap tiles) rendering a route LineString.
 * Client-only: loaded dynamically with ssr:false from the outing page.
 * Falls back to nothing when there is no geometry — the outing page then
 * shows the external route link instead (spec 5A).
 */
export default function RouteMap({
  coordinates,
  height = 320,
}: {
  coordinates: [number, number, number?][];
  height?: number;
}) {
  const elRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<unknown>(null);

  useEffect(() => {
    if (!elRef.current || coordinates.length === 0) return;
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");
      if (cancelled || !elRef.current) return;
      const latlngs = coordinates.map(([lng, lat]) => [lat, lng] as [number, number]);
      const map = L.map(elRef.current).fitBounds(L.latLngBounds(latlngs), { padding: [24, 24] });
      mapRef.current = map;
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      L.polyline(latlngs, { color: "#1b6b4a", weight: 4 }).addTo(map);
      L.circleMarker(latlngs[0], { radius: 7, color: "#1c7243", fillColor: "#1c7243", fillOpacity: 1 }).addTo(map).bindTooltip("Start");
      L.circleMarker(latlngs[latlngs.length - 1], { radius: 7, color: "#b3321f", fillColor: "#b3321f", fillOpacity: 1 }).addTo(map).bindTooltip("Finish");
    })();
    return () => {
      cancelled = true;
      const map = mapRef.current as { remove?: () => void } | null;
      if (map?.remove) map.remove();
      mapRef.current = null;
    };
  }, [coordinates]);

  if (coordinates.length === 0) return null;
  return <div ref={elRef} style={{ height, width: "100%" }} aria-label="Route map" />;
}
