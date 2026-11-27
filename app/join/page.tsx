import { getCurrentUser, isAuthConfigured } from "@/lib/auth";
import { getDb, isDbConfigured } from "@/lib/db";
import { isStripeConfigured } from "@/lib/stripe";

export const dynamic = "force-dynamic";

export default async function JoinPage() {
  let status: string | null = null;
  let email: string | null = null;
  if (isAuthConfigured()) {
    const user = await getCurrentUser().catch(() => null);
    email = user?.email ?? null;
    if (user && isDbConfigured()) {
      try {
        const db = getDb();
        const rows = await db`SELECT status FROM members WHERE id = ${user.id} LIMIT 1`;
        status = (rows as { status: string }[])[0]?.status ?? null;
      } catch {
        status = null;
      }
    }
  }

  return (
    <>
      <h1>Join TravelGather</h1>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>$49 a year. No outing fees.</h2>
        <ul>
          <li>Unlimited hikes and rides across eastern PA and New Jersey.</li>
          <li>Membership runs 12 months from the day you join, and renews on that anniversary.</li>
          <li>Cancel auto-renewal any time — your membership runs to the end of the paid year.</li>
          <li>Dues are non-refundable (a narrow exception for documented medical emergencies may be granted at admin discretion).</li>
          <li>Everyone pays, including leaders.</li>
        </ul>
        <p className="muted small">
          Not ready? Your first outing is free — create an account, sign the
          waiver, and try one outing before you join.
        </p>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Your details</h2>
        <p className="muted small">
          When signing up, you must provide your first and last name, address,
          telephone, and emergency contact. You can update these later in My account.
        </p>
        <form method="post" action="/api/account/profile">
          <label htmlFor="first_name">First name</label>
          <input id="first_name" name="first_name" required autoComplete="given-name" />
          <label htmlFor="last_name">Last name</label>
          <input id="last_name" name="last_name" required autoComplete="family-name" />
          <label htmlFor="address">Address</label>
          <input id="address" name="address" required autoComplete="street-address" />
          <label htmlFor="telephone">Telephone</label>
          <input id="telephone" name="telephone" required type="tel" autoComplete="tel" />
          <label htmlFor="emergency_name">Emergency contact name</label>
          <input id="emergency_name" name="emergency_name" required />
          <label htmlFor="emergency_phone">Emergency contact phone</label>
          <input id="emergency_phone" name="emergency_phone" required type="tel" />
          <button className="btn secondary" type="submit">Save my details</button>
        </form>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Pay dues</h2>
        {!isAuthConfigured() ? (
          <div className="notice amber">
            Sign-in is not configured yet. Set the Neon Auth keys (see README) to create an account and join.
          </div>
        ) : !email ? (
          <p>
            <a className="btn" href="/sign-in">Sign in or create an account</a>
          </p>
        ) : status === "active" ? (
          <p style={{ color: "var(--ok)", fontWeight: 600 }}>✓ Your membership is active.</p>
        ) : (
          <form method="post" action="/api/checkout">
            <p>
              You&apos;ll be taken to Stripe Checkout to pay $49 for a year of
              membership. Your card details are handled by Stripe — the site
              never sees or stores them.
            </p>
            <button className="btn" type="submit" disabled={!isStripeConfigured()}>
              {isStripeConfigured() ? "Pay $49 with Stripe Checkout" : "Stripe is not configured yet (see README)"}
            </button>
          </form>
        )}
      </div>
    </>
  );
}
