import QRCode from "qrcode";
import CheckInPanel from "@/components/CheckInPanel";
import RosterTable from "@/components/RosterTable";
import { getDb, isDbConfigured } from "@/lib/db";
import { getCurrentUser, isAuthConfigured } from "@/lib/auth";
import { appUrl } from "@/lib/stripe";
import type { Signup } from "@/lib/types";
import { currentWaiver, hasSignedCurrent } from "@/lib/waiver";

export const dynamic = "force-dynamic";

/**
 * Check-in page, opened from the leader's QR code (?outing=<id>&token=<token>).
 * Check-in window: 30 minutes before to 5 minutes after the start.
 * Check-in requires a signed, current waiver.
 */
export default async function CheckInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const outingId = params.outing ?? "";
  const token = params.token ?? "";

  let title = "Check-in";
  let windowOpen = false;
  let waiverSigned = false;
  let alreadyCheckedIn = false;
  let roster: Signup[] = [];
  let qrDataUrl: string | null = null;
  let error: string | null = null;

  if (!outingId || !token) {
    error = "This page is opened from the leader's QR code at the meeting place.";
  } else {
    const checkinUrl = `${appUrl()}/check-in?outing=${outingId}&token=${token}`;
    try {
      qrDataUrl = await QRCode.toDataURL(checkinUrl, { width: 220, margin: 1 });
    } catch {
      qrDataUrl = null;
    }
    if (isDbConfigured()) {
      try {
        const db = getDb();
        const orows = await db`
          SELECT id, title, starts_at, checkin_token FROM outings WHERE id = ${outingId} LIMIT 1
        `;
        const outing = (orows as any[])[0];
        if (!outing) {
          error = "Outing not found.";
        } else if (outing.checkin_token !== token) {
          error = "This check-in link is not valid for that outing.";
        } else {
          title = `Check in — ${outing.title}`;
          const now = Date.now();
          const start = new Date(outing.starts_at).getTime();
          windowOpen = now >= start - 30 * 60 * 1000 && now <= start + 5 * 60 * 1000;
          if (isAuthConfigured()) {
            const user = await getCurrentUser().catch(() => null);
            if (user) {
              const mrows = await db`
                SELECT waiver_accepted_at, waiver_version FROM members WHERE id = ${user.id} LIMIT 1
              `;
              waiverSigned = hasSignedCurrent((mrows as any[])[0], await currentWaiver(db));
              const srows = await db`
                SELECT checked_in_at FROM signups
                WHERE outing_id = ${outingId} AND member_id = ${user.id} AND status = 'confirmed' LIMIT 1
              `;
              alreadyCheckedIn = Boolean((srows as { checked_in_at: string | null }[])[0]?.checked_in_at);
            }
          }
          const rrows = await db`
            SELECT s.id, s.member_id, s.status, s.checked_in_at, s.checkin_method,
                   m.first_name || ' ' || m.last_name AS member_name,
                   COALESCE(m.waiver_version = (SELECT version FROM waiver_versions ORDER BY created_at DESC LIMIT 1), false) AS waiver_signed
            FROM signups s JOIN members m ON m.id = s.member_id
            WHERE s.outing_id = ${outingId} AND s.status = 'confirmed'
            ORDER BY m.first_name
          `;
          roster = rrows as Signup[];
        }
      } catch (err) {
        console.error("[check-in] failed to load:", err);
        error = "Could not load the outing.";
      }
    } else {
      error = "Check-in needs the database — connect Neon (DATABASE_URL) first.";
    }
  }

  return (
    <>
      <h1>{title}</h1>
      {error ? (
        <div className="notice amber">{error}</div>
      ) : (
        <>
          {!windowOpen && (
            <div className="notice amber">
              Check-in opens 30 minutes before the start and closes 5 minutes after it.
            </div>
          )}
          <CheckInPanel
            outingId={outingId}
            checkinToken={token}
            qrDataUrl={qrDataUrl}
            waiverSigned={waiverSigned}
            alreadyCheckedIn={alreadyCheckedIn}
          />
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Who&apos;s here</h2>
            <p className="small muted">Live roster: check-in and waiver status for each signed-up member.</p>
            <RosterTable signups={roster} />
          </div>
        </>
      )}
    </>
  );
}
