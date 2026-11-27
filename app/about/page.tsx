export default function AboutPage() {
  return (
    <>
      <h1>About &amp; safety</h1>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>What TravelGather is</h2>
        <p>
          TravelGather is a hiking and biking club for eastern Pennsylvania and
          New Jersey — Bucks, Chester, Delaware, Lehigh, Montgomery,
          Northampton and Philadelphia counties in PA, and Burlington, Camden,
          Gloucester, Hunterdon, Mercer and Warren in NJ.
        </p>
        <p>
          Membership is $49 a year, runs 12 months from the day you join, and
          renews automatically. Outings are free; the only fee is the
          membership fee. Everyone pays, including leaders.
        </p>
      </div>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Rules</h2>
        <ul>
          <li>Adults only. You confirm you are 18 or older when you create your account.</li>
          <li>Only members can sign up for outings — except one free trial outing for newcomers.</li>
          <li>No walk-ups: only members who signed up in advance can check in.</li>
          <li>Cancel up to 2 hours before the start (or a longer cut-off if the leader set one). Cancelling later, or not showing up, counts as a no-show.</li>
          <li>3 no-shows in a rolling year and an admin can remove you from the club for 12 months. You&apos;ll get a warning email after your second no-show.</li>
          <li>Helmets are required on all bike outings. Bring water and the gear listed on the outing.</li>
          <li>Leaders may cancel an outing for weather or safety. You&apos;ll be emailed if that happens.</li>
        </ul>
      </div>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Waiver</h2>
        <p>
          Every member accepts the club waiver when creating an account and
          when renewing. Check-in requires a signed, current waiver — if the
          waiver has been updated, you&apos;ll be asked to sign the new version
          before you can check in.
        </p>
        <p className="muted small">
          The waiver text is maintained by the club and reviewed by a lawyer.
          The current version is shown when you sign.
        </p>
      </div>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Refund policy</h2>
        <p>
          Membership dues are non-refundable. A narrow exception for documented
          medical emergencies may be granted at admin discretion. If you cancel
          auto-renewal, your membership continues until the end of the paid year.
        </p>
        <p>Outings are free, so there are no outing fees to refund.</p>
      </div>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Privacy</h2>
        <ul>
          <li>Member and participant lists are never public.</li>
          <li>Your address, telephone, emergency contact and other personal details are visible only to admins and the leader of an outing you signed up for.</li>
          <li>On an outing, fellow sign-ups see your name and award badges — nothing else.</li>
          <li>Attendance history is visible only to you, that outing&apos;s leader, and admins.</li>
          <li>The site does not track your location.</li>
        </ul>
      </div>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Contact</h2>
        <p>
          Questions? Email the club at{" "}
          <a href="mailto:hello@travelgather.club">hello@travelgather.club</a>.
        </p>
      </div>
    </>
  );
}
