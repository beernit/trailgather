"use client";

/** Simple SVG elevation profile from a GeoJSON LineString (no chart dependency). */
export default function ElevationProfile({
  coordinates,
}: {
  coordinates: [number, number, number?][];
}) {
  const elevations = coordinates
    .map((c) => (c[2] != null ? c[2] * 3.28084 : null))
    .filter((e): e is number => e != null);
  if (elevations.length < 2) return null;
  const min = Math.min(...elevations);
  const max = Math.max(...elevations);
  const w = 560;
  const h = 120;
  const span = max - min || 1;
  const pts = elevations
    .map((e, i) => {
      const x = (i / (elevations.length - 1)) * w;
      const y = h - 8 - ((e - min) / span) * (h - 16);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <figure>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label="Elevation profile">
        <polygon points={`0,${h} ${pts} ${w},${h}`} fill="#dceadb" stroke="none" />
        <polyline points={pts} fill="none" stroke="#1b6b4a" strokeWidth="2" />
      </svg>
      <figcaption className="muted small">
        Elevation {Math.round(min)}–{Math.round(max)} ft · gain{" "}
        {Math.round(elevations.reduce((acc, e, i) => (i > 0 && e - elevations[i - 1] > 1 ? acc + (e - elevations[i - 1]) : acc), 0))} ft
      </figcaption>
    </figure>
  );
}
