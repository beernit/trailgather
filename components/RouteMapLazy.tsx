"use client";

import NextDynamic from "next/dynamic";

/**
 * Client wrapper: `ssr: false` is only allowed in a Client Component.
 * Renders the Leaflet map once the page is in the browser.
 */
const RouteMap = NextDynamic(() => import("@/components/RouteMap"), { ssr: false });

export default function RouteMapLazy({
  coordinates,
  height,
}: {
  coordinates: [number, number, number?][];
  height?: number;
}) {
  return <RouteMap coordinates={coordinates} height={height} />;
}
