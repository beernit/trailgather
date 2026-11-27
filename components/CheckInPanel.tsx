"use client";

import { useState } from "react";

/**
 * Check-in panel (spec 5B): ≤ 3 taps. Shows the QR code for the leader to
 * display, and a Check in button for members. Enforces the waiver rule
 * server-side; this panel surfaces the server's answer.
 */
export default function CheckInPanel({
  outingId,
  checkinToken,
  qrDataUrl,
  waiverSigned,
  alreadyCheckedIn,
}: {
  outingId: string;
  checkinToken: string;
  qrDataUrl: string | null;
  waiverSigned: boolean;
  alreadyCheckedIn: boolean;
}) {
  const [state, setState] = useState<"idle" | "working" | "done" | "error">(
    alreadyCheckedIn ? "done" : "idle",
  );
  const [message, setMessage] = useState<string | null>(null);

  async function checkIn(method: "qr" | "button") {
    setState("working");
    setMessage(null);
    try {
      const res = await fetch(`/api/outings/${outingId}/check-in`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: checkinToken, method }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setState("error");
        setMessage(data.error ?? "Check-in failed.");
        return;
      }
      setState("done");
      setMessage("Checked in — have a great outing!");
    } catch {
      setState("error");
      setMessage("Network error. Ask the leader to check you in.");
    }
  }

  return (
    <div className="card">
      {!waiverSigned && (
        <div className="notice danger">
          Check-in requires a signed, current waiver.{" "}
          <a href="/account">Sign the waiver in My account</a> first.
        </div>
      )}
      {state === "done" ? (
        <p style={{ color: "var(--ok)", fontWeight: 700 }}>✓ Checked in</p>
      ) : (
        <button
          className="btn"
          disabled={state === "working" || !waiverSigned}
          onClick={() => checkIn("button")}
        >
          {state === "working" ? "Checking in…" : "Check in"}
        </button>
      )}
      {message && <p className={state === "error" ? "" : "muted"}>{message}</p>}
      {qrDataUrl && (
        <div style={{ marginTop: 16 }}>
          <p className="small muted">
            Leader: show this QR code at the meeting place. Members scan it to
            check in (or tap the button above).
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrDataUrl} alt="Check-in QR code" width={220} height={220} />
        </div>
      )}
    </div>
  );
}
