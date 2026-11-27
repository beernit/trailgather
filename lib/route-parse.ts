/**
 * Route file parsing: GPX, TCX and FIT.
 * Pulls as much information as possible from the file (spec 5A): distance,
 * climb/loss, elevation profile, start/end points, duration, average
 * pace/speed, min/max elevation. Returns a simplified GeoJSON LineString
 * for storage and on-site map display.
 *
 * Runs server-side only (API route). FIT support uses `fit-file-parser`.
 */
import { XMLParser } from "fast-xml-parser";
import { totalDistanceMi, elevationGainLoss, simplify } from "./geo";
import type { ParsedRoute, GeoJSONLineString } from "./types";

type RawPoint = { lat: number; lng: number; ele: number | null; time: string | null };

function finish(points: RawPoint[]): ParsedRoute {
  const coords: [number, number, number?][] = points.map((p) => {
    const c: [number, number, number?] = [p.lng, p.lat];
    if (p.ele != null) c[2] = p.ele;
    return c;
  });
  const distance = totalDistanceMi(points);
  const { gainFt, lossFt } = elevationGainLoss(points.map((p) => p.ele));
  const eles = points.map((p) => p.ele).filter((e): e is number => e != null);
  let durationMinutes: number | null = null;
  const times = points.map((p) => p.time).filter((t): t is string => t != null);
  if (times.length >= 2) {
    const start = new Date(times[0]).getTime();
    const end = new Date(times[times.length - 1]).getTime();
    if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
      durationMinutes = Math.round((end - start) / 60000);
    }
  }
  const hours = durationMinutes != null ? durationMinutes / 60 : null;
  const avgSpeedMph =
    hours && hours > 0 ? Math.round((distance / hours) * 10) / 10 : null;
  const geometry: GeoJSONLineString = {
    type: "LineString",
    coordinates: simplify(coords, 0.0001),
  };
  return {
    points,
    distance_miles: Math.round(distance * 100) / 100,
    elevation_ft: Math.round(gainFt),
    elevation_loss_ft: Math.round(lossFt),
    duration_minutes: durationMinutes,
    avg_speed_mph: avgSpeedMph,
    min_elevation_ft: eles.length ? Math.round(Math.min(...eles) * 3.28084) : null,
    max_elevation_ft: eles.length ? Math.round(Math.max(...eles) * 3.28084) : null,
    start: points.length ? { lat: points[0].lat, lng: points[0].lng } : null,
    end: points.length
      ? { lat: points[points.length - 1].lat, lng: points[points.length - 1].lng }
      : null,
    geometry,
  };
}

function asArray<T>(v: T | T[] | undefined | null): T[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

function parseGpx(text: string): ParsedRoute {
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });
  const doc = parser.parse(text) as Record<string, any>;
  const points: RawPoint[] = [];
  const gpx = doc.gpx ?? {};
  // Tracks (trk > trkseg > trkpt) and routes (rte > rtept).
  for (const trk of asArray(gpx.trk)) {
    for (const seg of asArray(trk.trkseg)) {
      for (const pt of asArray(seg.trkpt)) {
        const lat = parseFloat(pt["@_lat"]);
        const lng = parseFloat(pt["@_lon"]);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        points.push({
          lat,
          lng,
          ele: pt.ele != null ? parseFloat(pt.ele) : null,
          time: typeof pt.time === "string" ? pt.time : null,
        });
      }
    }
  }
  if (points.length === 0) {
    for (const rte of asArray(gpx.rte)) {
      for (const pt of asArray(rte.rtept)) {
        const lat = parseFloat(pt["@_lat"]);
        const lng = parseFloat(pt["@_lon"]);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        points.push({
          lat,
          lng,
          ele: pt.ele != null ? parseFloat(pt.ele) : null,
          time: null,
        });
      }
    }
  }
  if (points.length === 0) throw new Error("No track points found in GPX file");
  return finish(points);
}

function parseTcx(text: string): ParsedRoute {
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });
  const doc = parser.parse(text) as Record<string, any>;
  const points: RawPoint[] = [];
  const folders = asArray(doc.TrainingCenterDatabase?.Folders);
  const activities =
    doc.TrainingCenterDatabase?.Activities?.Activity ??
    (folders.length ? [] : undefined);
  for (const activity of asArray(activities)) {
    for (const lap of asArray(activity.Lap)) {
      for (const track of asArray(lap.Track)) {
        for (const pt of asArray(track.Trackpoint)) {
          const pos = pt.Position;
          if (!pos) continue;
          const lat = parseFloat(pos.LatitudeDegrees);
          const lng = parseFloat(pos.LongitudeDegrees);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
          points.push({
            lat,
            lng,
            ele: pt.AltitudeMeters != null ? parseFloat(pt.AltitudeMeters) : null,
            time: typeof pt.Time === "string" ? pt.Time : null,
          });
        }
      }
    }
  }
  if (points.length === 0) throw new Error("No track points found in TCX file");
  return finish(points);
}

async function parseFit(buffer: Buffer): Promise<ParsedRoute> {
  // fit-file-parser is callback-based and ships no types; load dynamically so
  // the client bundle never includes it.
  const mod = (await import("fit-file-parser")) as unknown as {
    default: new (options: Record<string, unknown>) => {
      parse: (content: ArrayBuffer, cb: (err: Error | null, data: any) => void) => void;
    };
  };
  const FitParser = mod.default;
  const parser = new FitParser({
    force: true,
    speedUnit: "mph",
    lengthUnit: "mi",
    temperatureUnit: "celsius",
    elapsedRecordField: true,
    mode: "list",
  });
  const content = buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength
  ) as ArrayBuffer; // Node Buffers are ArrayBuffer-backed, not SharedArrayBuffer.
  const data = await new Promise<any>((resolve, reject) => {
    parser.parse(
      content,
      (err, parsed) => (err ? reject(err) : resolve(parsed)),
    );
  });
  const points: RawPoint[] = [];
  for (const record of asArray(data?.records)) {
    const lat = record.position_lat;
    const lng = record.position_long;
    if (typeof lat !== "number" || typeof lng !== "number") continue;
    points.push({
      lat,
      lng,
      ele: typeof record.altitude === "number" ? record.altitude : null,
      time: record.timestamp ? new Date(record.timestamp).toISOString() : null,
    });
  }
  if (points.length === 0) throw new Error("No track points found in FIT file");
  return finish(points);
}

export type RouteFileKind = "gpx" | "tcx" | "fit";

/** Parse an uploaded route file buffer by extension. */
export async function parseRouteFile(
  buffer: Buffer,
  kind: RouteFileKind,
): Promise<ParsedRoute> {
  if (kind === "gpx") return parseGpx(buffer.toString("utf-8"));
  if (kind === "tcx") return parseTcx(buffer.toString("utf-8"));
  return parseFit(buffer);
}

export function kindFromFilename(filename: string): RouteFileKind | null {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".gpx")) return "gpx";
  if (lower.endsWith(".tcx")) return "tcx";
  if (lower.endsWith(".fit")) return "fit";
  return null;
}
