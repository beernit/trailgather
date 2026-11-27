/**
 * Award badges (spec 5C). Starter automatic badges for v1; admins can define
 * more and award special ones. Badges are earned from *attended* outings
 * (check-in records), never from sign-ups alone.
 */
import type { NeonQueryFn } from "./db";

export interface BadgeRule {
  slug: string;
  name: string;
  description: string;
  icon: string;
  /** 'outings' | 'miles' | 'leading' | 'clean_year' | 'multi_modal' */
  kind: "outings" | "miles" | "leading" | "clean_year" | "multi_modal";
  threshold: number | null;
}

export const STARTER_BADGES: BadgeRule[] = [
  { slug: "first-outing", name: "First Outing", description: "Completed your first outing.", icon: "🥾", kind: "outings", threshold: 1 },
  { slug: "5-outings", name: "5 Outings", description: "Completed 5 outings.", icon: "🥾", kind: "outings", threshold: 5 },
  { slug: "10-outings", name: "10 Outings", description: "Completed 10 outings.", icon: "🥾", kind: "outings", threshold: 10 },
  { slug: "25-outings", name: "25 Outings", description: "Completed 25 outings.", icon: "🥾", kind: "outings", threshold: 25 },
  { slug: "50-outings", name: "50 Outings", description: "Completed 50 outings.", icon: "🏆", kind: "outings", threshold: 50 },
  { slug: "50-miles", name: "50 Miles", description: "Covered 50 miles on outings.", icon: "🛤️", kind: "miles", threshold: 50 },
  { slug: "100-miles", name: "100 Miles", description: "Covered 100 miles on outings.", icon: "🛤️", kind: "miles", threshold: 100 },
  { slug: "250-miles", name: "250 Miles", description: "Covered 250 miles on outings.", icon: "🛤️", kind: "miles", threshold: 250 },
  { slug: "first-time-leading", name: "First Time Leading", description: "Led your first outing.", icon: "🧭", kind: "leading", threshold: 1 },
  { slug: "clean-year", name: "Clean Year", description: "A full year with no no-shows.", icon: "✨", kind: "clean_year", threshold: null },
  { slug: "multi-modal", name: "Multi-Modal", description: "Completed both a hike and a bike outing.", icon: "🚲", kind: "multi_modal", threshold: null },
];

export interface AttendanceStats {
  outingsAttended: number;
  miles: number;
  outingsLed: number;
  attendedHike: boolean;
  attendedBike: boolean;
  noShowsRollingYear: number;
}

/** Load the attendance stats that badge rules are evaluated against. */
export async function loadAttendanceStats(
  db: NeonQueryFn,
  memberId: string,
): Promise<AttendanceStats> {
  const rows = await db`
    SELECT
      COUNT(*) FILTER (WHERE s.checked_in_at IS NOT NULL)::int AS outings_attended,
      COALESCE(SUM(o.distance_miles) FILTER (WHERE s.checked_in_at IS NOT NULL), 0)::float AS miles,
      BOOL_OR(o.type = 'hike' AND s.checked_in_at IS NOT NULL) AS attended_hike,
      BOOL_OR(o.type = 'bike' AND s.checked_in_at IS NOT NULL) AS attended_bike
    FROM signups s
    JOIN outings o ON o.id = s.outing_id
    WHERE s.member_id = ${memberId}
  `;
  const led = await db`
    SELECT COUNT(*)::int AS n FROM outings
    WHERE leader_id = ${memberId} AND attendance_finalized_at IS NOT NULL
  `;
  const r = (rows as any[])[0] ?? {};
  return {
    outingsAttended: r.outings_attended ?? 0,
    miles: Math.round((r.miles ?? 0) * 10) / 10,
    outingsLed: (led as { n: number }[])[0]?.n ?? 0,
    attendedHike: Boolean(r.attended_hike),
    attendedBike: Boolean(r.attended_bike),
    noShowsRollingYear: 0, // filled in by the caller via lib/noshows when needed
  };
}

export function badgeEarned(rule: BadgeRule, stats: AttendanceStats): boolean {
  switch (rule.kind) {
    case "outings":
      return stats.outingsAttended >= (rule.threshold ?? 0);
    case "miles":
      return stats.miles >= (rule.threshold ?? 0);
    case "leading":
      return stats.outingsLed >= (rule.threshold ?? 0);
    case "clean_year":
      return stats.outingsAttended > 0 && stats.noShowsRollingYear === 0;
    case "multi_modal":
      return stats.attendedHike && stats.attendedBike;
  }
}

/**
 * Evaluate automatic badges for a member and insert any newly earned ones.
 * Returns the names of badges newly awarded. Safe to call after every
 * attendance finalization; already-awarded badges are skipped.
 */
export async function awardAutomaticBadges(
  db: NeonQueryFn,
  memberId: string,
): Promise<string[]> {
  const stats = await loadAttendanceStats(db, memberId);
  const { countNoShowsRollingYear } = await import("./noshows");
  stats.noShowsRollingYear = await countNoShowsRollingYear(db, memberId);
  const newly: string[] = [];
  for (const rule of STARTER_BADGES) {
    if (!badgeEarned(rule, stats)) continue;
    const existing = await db`
      SELECT 1 FROM member_badges mb
      JOIN badges b ON b.id = mb.badge_id
      WHERE mb.member_id = ${memberId} AND b.name = ${rule.name} LIMIT 1
    `;
    if ((existing as unknown[]).length > 0) continue;
    const badge = await db`
      SELECT id FROM badges WHERE name = ${rule.name} LIMIT 1
    `;
    const badgeId = (badge as { id: string }[])[0]?.id;
    if (!badgeId) continue; // badge not seeded yet; admin-defined badges live in the table
    await db`
      INSERT INTO member_badges (member_id, badge_id, awarded_at, awarded_by)
      VALUES (${memberId}, ${badgeId}, NOW(), NULL)
      ON CONFLICT (member_id, badge_id) DO NOTHING
    `;
    newly.push(rule.name);
  }
  return newly;
}
