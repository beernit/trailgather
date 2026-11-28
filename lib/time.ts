/**
 * Outing times are club-local (eastern PA + NJ). Servers such as Vercel run
 * in UTC, so every parse and every display must name the time zone.
 */
export const CLUB_TIME_ZONE = "America/New_York";

/** Minutes the club zone is ahead of UTC at a given instant (negative here). */
function offsetMinutes(at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CLUB_TIME_ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(at);
  const n = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const wall = Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second"));
  return Math.round((wall - at.getTime()) / 60000);
}

/** Parse a datetime-local value ("2026-12-05T09:00") as club-local time. */
export function parseClubDateTime(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value);
  if (!m) return null;
  const [y, mo, d, h, mi, s] = m.slice(1).map((x) => Number(x ?? 0));
  const wall = Date.UTC(y!, mo! - 1, d!, h!, mi!, s || 0);
  // Two passes so times near a daylight-saving change get the right offset.
  let utc = wall - offsetMinutes(new Date(wall)) * 60000;
  utc = wall - offsetMinutes(new Date(utc)) * 60000;
  return new Date(utc);
}

export function formatClubDateTime(value: string | Date, options: Intl.DateTimeFormatOptions = {}): string {
  return new Date(value).toLocaleString("en-US", { ...options, timeZone: CLUB_TIME_ZONE });
}

export function formatClubDate(value: string | Date, options: Intl.DateTimeFormatOptions = {}): string {
  return new Date(value).toLocaleDateString("en-US", { ...options, timeZone: CLUB_TIME_ZONE });
}

export function formatClubTime(value: string | Date, options: Intl.DateTimeFormatOptions = {}): string {
  return new Date(value).toLocaleTimeString("en-US", { ...options, timeZone: CLUB_TIME_ZONE });
}

/** Calendar day in the club zone, as YYYY-MM-DD. */
export function clubDay(value: string | Date): string {
  return new Date(value).toLocaleDateString("en-CA", { timeZone: CLUB_TIME_ZONE });
}
