/**
 * No-show rules (spec sections 3 and 5B).
 * - Cancel up to the cut-off (2 hours before start, or a longer
 *   leader-configured cut-off) or it counts as a no-show.
 * - No-shows are counted only after the leader marks attendance final.
 * - 3 no-shows in a rolling year => the member can be removed.
 */
import type { NeonQueryFn } from "./db";

export const DEFAULT_CANCEL_CUTOFF_HOURS = 2;
export const NO_SHOW_LIMIT = 3;

export function cancelCutoffHours(outingCancelCutoff: number | null): number {
  return outingCancelCutoff != null && outingCancelCutoff > DEFAULT_CANCEL_CUTOFF_HOURS
    ? outingCancelCutoff
    : DEFAULT_CANCEL_CUTOFF_HOURS;
}

/** Was this cancellation late enough to count as a no-show? */
export function isLateCancel(
  canceledAt: Date,
  startsAt: Date,
  outingCancelCutoff: number | null,
): boolean {
  const cutoffMs = cancelCutoffHours(outingCancelCutoff) * 60 * 60 * 1000;
  return startsAt.getTime() - canceledAt.getTime() < cutoffMs;
}

export interface NoShowRecord {
  outing_id: string;
  starts_at: string;
  reason: "late_cancel" | "did_not_show";
}

/**
 * Count a member's no-shows in the trailing 12 months.
 * A no-show is a confirmed signup that was either cancelled inside the
 * cut-off window or never checked in, on an outing whose attendance was
 * marked final. (Spec: counted only after the leader marks attendance final.)
 */
export async function countNoShowsRollingYear(
  db: NeonQueryFn,
  memberId: string,
  now = new Date(),
): Promise<number> {
  const yearAgo = new Date(now);
  yearAgo.setFullYear(yearAgo.getFullYear() - 1);
  const rows = await db`
    SELECT COUNT(*)::int AS n
    FROM signups s
    JOIN outings o ON o.id = s.outing_id
    WHERE s.member_id = ${memberId}
      AND o.attendance_finalized_at IS NOT NULL
      AND o.starts_at >= ${yearAgo.toISOString()}
      AND (
        (s.status = 'canceled' AND s.canceled_at IS NOT NULL
         AND o.starts_at - s.canceled_at < make_interval(hours => COALESCE(o.cancel_cutoff_hours, 2)))
        OR (s.status = 'confirmed' AND s.checked_in_at IS NULL)
      )
  `;
  return (rows as { n: number }[])[0]?.n ?? 0;
}

/** List the member's no-shows in the trailing 12 months (for admin review). */
export async function listNoShowsRollingYear(
  db: NeonQueryFn,
  memberId: string,
  now = new Date(),
): Promise<NoShowRecord[]> {
  const yearAgo = new Date(now);
  yearAgo.setFullYear(yearAgo.getFullYear() - 1);
  const rows = await db`
    SELECT o.id AS outing_id, o.starts_at,
      CASE WHEN s.status = 'canceled' THEN 'late_cancel' ELSE 'did_not_show' END AS reason
    FROM signups s
    JOIN outings o ON o.id = s.outing_id
    WHERE s.member_id = ${memberId}
      AND o.attendance_finalized_at IS NOT NULL
      AND o.starts_at >= ${yearAgo.toISOString()}
      AND (
        (s.status = 'canceled' AND s.canceled_at IS NOT NULL
         AND o.starts_at - s.canceled_at < make_interval(hours => COALESCE(o.cancel_cutoff_hours, 2)))
        OR (s.status = 'confirmed' AND s.checked_in_at IS NULL)
      )
    ORDER BY o.starts_at DESC
  `;
  return rows as NoShowRecord[];
}
