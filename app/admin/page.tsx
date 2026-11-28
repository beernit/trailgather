import { getCurrentUser, isAuthConfigured } from "@/lib/auth";
import { getDb, isDbConfigured } from "@/lib/db";
import { countNoShowsRollingYear } from "@/lib/noshows";
import { formatClubDate } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!isAuthConfigured()) {
    return (
      <>
        <h1>Admin dashboard</h1>
        <div className="notice amber">Sign-in is not configured yet. Set the Neon Auth keys (see README).</div>
      </>
    );
  }
  const user = await getCurrentUser().catch(() => null);
  if (!user) {
    return (
      <>
        <h1>Admin dashboard</h1>
        <p><a className="btn" href="/sign-in">Sign in</a></p>
      </>
    );
  }

  let isAdmin = false;
  let members: any[] = [];
  let applications: any[] = [];
  let noShowCounts: Record<string, number> = {};
  if (isDbConfigured()) {
    try {
      const db = getDb();
      const mrows = await db`SELECT role FROM members WHERE id = ${user.id} LIMIT 1`;
      isAdmin = (mrows as { role: string }[])[0]?.role === "admin";
      if (isAdmin) {
        members = (await db`
          SELECT id, username, first_name, last_name, email, role, status,
                 membership_expires_at, removed_at
          FROM members ORDER BY created_at DESC LIMIT 100
        `) as any[];
        applications = (await db`
          SELECT la.*, m.first_name || ' ' || m.last_name AS applicant
          FROM leader_applications la JOIN members m ON m.id = la.member_id
          WHERE la.status = 'pending' ORDER BY la.created_at ASC
        `) as any[];
        for (const m of members) {
          noShowCounts[m.id] = await countNoShowsRollingYear(db, m.id);
        }
      }
    } catch (err) {
      console.error("[admin] failed to load:", err);
    }
  }

  if (!isAdmin) {
    return (
      <>
        <h1>Admin dashboard</h1>
        <div className="notice amber">This page is for club admins.</div>
      </>
    );
  }

  return (
    <>
      <h1>Admin dashboard</h1>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Leader applications ({applications.length} pending)</h2>
        {applications.length === 0 ? (
          <p className="muted">No pending applications.</p>
        ) : (
          applications.map((a) => (
            <div key={a.id} style={{ borderTop: "1px solid var(--line)", paddingTop: 12, marginTop: 12 }}>
              <p><strong>{a.applicant}</strong> — applied {formatClubDate(a.created_at)}</p>
              <pre className="small" style={{ whiteSpace: "pre-wrap" }}>{JSON.stringify(a.answers, null, 2)}</pre>
              <form method="post" action="/api/leader-applications" style={{ display: "inline-block", marginRight: 8 }}>
                <input type="hidden" name="application_id" value={a.id} />
                <input type="hidden" name="decision" value="approved" />
                <button className="btn" type="submit">Approve</button>
              </form>
              <form method="post" action="/api/leader-applications" style={{ display: "inline-block" }}>
                <input type="hidden" name="application_id" value={a.id} />
                <input type="hidden" name="decision" value="declined" />
                <button className="btn danger" type="submit">Decline</button>
              </form>
            </div>
          ))
        )}
        <h3>Promote a member to leader</h3>
        <p className="small muted">Admins can promote any member to leader at any time, without an application.</p>
        <form method="post" action="/api/admin/promote">
          <label htmlFor="promote-email">Member email</label>
          <input id="promote-email" name="email" type="email" required />
          <button className="btn" type="submit">Promote to leader</button>
        </form>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Members ({members.length})</h2>
        <p className="small muted">Personal details are visible only to admins and the relevant outing leader.</p>
        <table>
          <thead>
            <tr><th>Member</th><th>Role</th><th>Status</th><th>No-shows (12 mo)</th><th>Expires</th><th></th></tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id}>
                <td>{m.first_name} {m.last_name}<br /><span className="small muted">{m.email}</span></td>
                <td>{m.role}</td>
                <td>{m.status}</td>
                <td>{noShowCounts[m.id] ?? 0}</td>
                <td>{m.membership_expires_at ? formatClubDate(m.membership_expires_at) : "—"}</td>
                <td>
                  {m.status !== "removed" && (
                    <form method="post" action="/api/admin/remove-member">
                      <input type="hidden" name="member_id" value={m.id} />
                      <button className="btn danger" type="submit">Remove (12 mo)</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Award a special badge</h2>
        <form method="post" action="/api/admin/award-badge">
          <label htmlFor="badge-member">Member email</label>
          <input id="badge-member" name="email" type="email" required />
          <label htmlFor="badge-name">Badge name</label>
          <input id="badge-name" name="badge" required placeholder="e.g. Trail Angel" />
          <button className="btn" type="submit">Award badge</button>
        </form>
      </div>
    </>
  );
}
