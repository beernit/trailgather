import type { Signup } from "@/lib/types";
import { formatClubTime } from "@/lib/time";

/**
 * Leader roster: per-member check-in status + waiver status (spec 5B).
 * Rendered on the leader dashboard and the check-in page.
 * When `outingId` and `leaderControls` are set, each row gets leader
 * check-in / undo buttons (logged in checkin_overrides).
 */
export default function RosterTable({
  signups,
  outingId,
  leaderControls,
  checkinToken,
}: {
  signups: Signup[];
  outingId?: string;
  leaderControls?: boolean;
  checkinToken?: string;
}) {
  if (signups.length === 0) return <p className="muted">Nobody signed up yet.</p>;
  return (
    <table>
      <thead>
        <tr>
          <th>Member</th>
          <th>Badges</th>
          <th>Checked in</th>
          <th>Waiver</th>
          {leaderControls && <th>Leader</th>}
        </tr>
      </thead>
      <tbody>
        {signups.map((s) => (
          <tr key={s.id}>
            <td>{s.member_name ?? s.member_id}</td>
            <td>{(s.badges ?? []).map((b) => <span key={b} className="badge">{b}</span>)}</td>
            <td>
              {s.checked_in_at ? (
                <span style={{ color: "var(--ok)" }}>✓ {formatClubTime(s.checked_in_at, { hour: "numeric", minute: "2-digit" })}</span>
              ) : (
                <span className="muted">Not yet</span>
              )}
            </td>
            <td>
              {s.waiver_signed ? (
                <span style={{ color: "var(--ok)" }}>✓ Signed</span>
              ) : (
                <span style={{ color: "var(--danger)" }}>Not signed</span>
              )}
            </td>
            {leaderControls && outingId && (
              <td>
                {!s.checked_in_at && (
                  <form method="post" action={`/api/outings/${outingId}/check-in?leader=1&member=${s.member_id}`}>
                    <input type="hidden" name="token" value={checkinToken ?? ""} />
                    <input type="hidden" name="method" value="leader" />
                    <input type="hidden" name="member_id" value={s.member_id} />
                    <button className="btn secondary" type="submit">Check in</button>
                  </form>
                )}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
