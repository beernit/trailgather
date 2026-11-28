import Link from "next/link";
import { getCurrentUser, isAuthConfigured } from "@/lib/auth";
import { getDb, isDbConfigured } from "@/lib/db";
import { statusLabel } from "@/lib/membership";
import { countNoShowsRollingYear } from "@/lib/noshows";
import type { Member } from "@/lib/types";
import { currentWaiver, hasSignedCurrent } from "@/lib/waiver";
import { formatClubDate } from "@/lib/time";
import { signOut } from "../sign-in/actions";

export const dynamic = "force-dynamic";

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const query = await searchParams;
  if (!isAuthConfigured()) {
    return (
      <>
        <h1>My account</h1>
        <div className="notice amber">Sign-in is not configured yet. Set the Neon Auth keys (see README).</div>
      </>
    );
  }
  const user = await getCurrentUser().catch(() => null);
  if (!user) {
    return (
      <>
        <h1>My account</h1>
        <p><a className="btn" href="/sign-in">Sign in</a></p>
      </>
    );
  }

  let member: Member | null = null;
  let signups: any[] = [];
  let badges: { name: string; icon: string | null }[] = [];
  let noShows = 0;
  let waiver: { version: string; content: string } | null = null;
  if (isDbConfigured()) {
    try {
      const db = getDb();
      const mrows = await db`SELECT * FROM members WHERE id = ${user.id} LIMIT 1`;
      member = (mrows as Member[])[0] ?? null;
      if (member) {
        waiver = await currentWaiver(db);
        const srows = await db`
          SELECT s.*, o.title, o.starts_at FROM signups s
          JOIN outings o ON o.id = s.outing_id
          WHERE s.member_id = ${user.id} ORDER BY o.starts_at DESC
        `;
        signups = srows as any[];
        const brows = await db`
          SELECT b.name, b.icon FROM member_badges mb
          JOIN badges b ON b.id = mb.badge_id
          WHERE mb.member_id = ${user.id} ORDER BY mb.awarded_at DESC
        `;
        badges = brows as { name: string; icon: string | null }[];
        noShows = await countNoShowsRollingYear(db, user.id);
      }
    } catch (err) {
      console.error("[account] failed to load:", err);
    }
  }

  return (
    <>
      <h1>My account</h1>
      <form action={signOut}><button className="btn secondary" type="submit">Sign out</button></form>
      {query.error && <div className="notice danger">{query.error}</div>}
      {query.signed === "1" && <div className="notice ok">Waiver signed. You can now sign up for outings.</div>}
      {!member ? (
        <div className="notice amber">
          No member record yet. Complete your details on the <Link href="/join">Join page</Link> to create one.
        </div>
      ) : (
        <>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>{member.first_name} {member.last_name}</h2>
            <p className="muted">@{member.username} · {member.email}</p>
            <p><strong>Membership:</strong> {statusLabel(member.status)}</p>
            {member.membership_expires_at && (
              <p><strong>Renews / expires:</strong> {formatClubDate(member.membership_expires_at, { year: "numeric", month: "long", day: "numeric" })}</p>
            )}
            <p><strong>No-shows in the last year:</strong> {noShows} (3 means an admin can remove you for 12 months)</p>
            {hasSignedCurrent(member, waiver) ? (
              <p style={{ color: "var(--ok)" }}>✓ Waiver signed {formatClubDate(member.waiver_accepted_at!)}</p>
            ) : !waiver ? (
              <p style={{ color: "var(--danger)" }}>
                The club has not published its waiver yet, so outing sign-up is not open.
              </p>
            ) : (
              <form method="post" action="/api/account/waiver">
                <h3>Waiver (version {waiver.version})</h3>
                <p style={{ whiteSpace: "pre-wrap" }}>{waiver.content}</p>
                <input type="hidden" name="version" value={waiver.version} />
                <p><label><input type="checkbox" name="adult" value="yes" required /> I am 18 or older.</label></p>
                <p><label><input type="checkbox" name="agree" value="yes" required /> I have read and accept this waiver.</label></p>
                <button className="btn" type="submit">Sign waiver</button>
              </form>
            )}
            <form method="post" action="/api/account/profile">
              <h3>Profile</h3>
              <label htmlFor="address">Address</label>
              <input id="address" name="address" defaultValue={member.address ?? ""} />
              <label htmlFor="telephone">Telephone</label>
              <input id="telephone" name="telephone" defaultValue={member.telephone ?? ""} />
              <label htmlFor="emergency_name">Emergency contact name</label>
              <input id="emergency_name" name="emergency_name" defaultValue={member.emergency_name ?? ""} />
              <label htmlFor="emergency_phone">Emergency contact phone</label>
              <input id="emergency_phone" name="emergency_phone" defaultValue={member.emergency_phone ?? ""} />
              <button className="btn secondary" type="submit">Save changes</button>
            </form>
            {member.status === "active" && (
              <form method="post" action="/api/membership/cancel-renewal" style={{ marginTop: 16 }}>
                <button className="btn danger" type="submit">Cancel auto-renewal</button>
                <p className="small muted">Your membership continues until the end of the paid year. No refund of dues.</p>
              </form>
            )}
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0 }}>Award badges</h2>
            {badges.length === 0 ? (
              <p className="muted">No badges yet — finish an outing to earn your first one.</p>
            ) : (
              <p>{badges.map((b) => <span key={b.name} className="badge">{b.icon ?? "🏅"} {b.name}</span>)}</p>
            )}
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0 }}>My sign-ups</h2>
            {signups.length === 0 ? (
              <p className="muted">No sign-ups yet. <Link href="/outings">Browse outings</Link>.</p>
            ) : (
              <table>
                <thead><tr><th>Outing</th><th>When</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  {signups.map((s) => (
                    <tr key={s.id}>
                      <td><Link href={`/outings/${s.outing_id}`}>{s.title}</Link></td>
                      <td>{formatClubDate(s.starts_at, { month: "short", day: "numeric" })}</td>
                      <td>{s.status}{s.checked_in_at ? " · checked in" : ""}</td>
                      <td>
                        {s.status === "confirmed" && (
                          <form method="post" action={`/api/outings/${s.outing_id}/cancel`}>
                            <button className="btn secondary" type="submit">Cancel</button>
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0 }}>Become a leader</h2>
            <p className="small muted">
              Leaders post outings. To apply you must have attended at least 2 outings as a member.
              Answer a few questions and an admin will review your application. (An admin can also
              promote any member to leader at any time.)
            </p>
            <form method="post" action="/api/leader-applications">
              <label htmlFor="experience">Your leading / group-outing experience</label>
              <textarea id="experience" name="experience" rows={3} required />
              <label htmlFor="why">Why do you want to lead?</label>
              <textarea id="why" name="why" rows={3} required />
              <label htmlFor="areas">Areas / routes you know well</label>
              <input id="areas" name="areas" />
              <button className="btn" type="submit">Apply to be a leader</button>
            </form>
          </div>
        </>
      )}
    </>
  );
}
