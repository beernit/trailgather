/** Small geography helpers: haversine distance and Douglas-Peucker simplification. */

const EARTH_RADIUS_MI = 3958.8;

export function haversineMi(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const la1 = (aLat * Math.PI) / 180;
  const la2 = (bLat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_MI * Math.asin(Math.sqrt(h));
}

export function totalDistanceMi(
  points: { lat: number; lng: number }[],
): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += haversineMi(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng);
  }
  return total;
}

/** Elevation gain / loss in feet, ignoring tiny GPS jitter (< 1 ft per step). */
export function elevationGainLoss(
  elevations: (number | null)[],
): { gainFt: number; lossFt: number } {
  let gain = 0;
  let loss = 0;
  let prev: number | null = null;
  for (const ele of elevations) {
    if (ele == null) continue;
    if (prev != null) {
      const d = (ele - prev) * 3.28084;
      if (d > 1) gain += d;
      else if (d < -1) loss += -d;
    }
    prev = ele;
  }
  return { gainFt: gain, lossFt: loss };
}

type Pt = [number, number, number?];

function perpendicularDistance(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  if (dx === 0 && dy === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy);
  const cx = a[0] + t * dx;
  const cy = a[1] + t * dy;
  return Math.hypot(p[0] - cx, p[1] - cy);
}

/** Douglas-Peucker simplification for GeoJSON coordinates. */
export function simplify(points: Pt[], toleranceDeg = 0.0001): Pt[] {
  if (points.length <= 2) return points;
  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [first, last] = stack.pop() as [number, number];
    let maxDist = 0;
    let index = -1;
    for (let i = first + 1; i < last; i++) {
      const d = perpendicularDistance(points[i], points[first], points[last]);
      if (d > maxDist) {
        maxDist = d;
        index = i;
      }
    }
    if (index !== -1 && maxDist > toleranceDeg) {
      keep[index] = true;
      stack.push([first, index], [index, last]);
    }
  }
  return points.filter((_, i) => keep[i]);
}
