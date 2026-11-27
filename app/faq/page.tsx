export default function FaqPage() {
  return (
    <>
      <h1>FAQ</h1>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Membership</h2>
        <p><strong>How much is membership?</strong><br />$49 a year. Everyone pays, including leaders. Membership runs 12 months from the day you join and renews on that anniversary — not a calendar year.</p>
        <p><strong>Are outings free?</strong><br />Yes. The only fee is the $49 membership fee. There are no per-outing charges.</p>
        <p><strong>What if my renewal payment fails?</strong><br />You get email reminders and a 5-day grace period to update your payment method. A banner appears on every page while you&apos;re in grace. If the 5 days pass without a successful payment, your membership lapses and future outing sign-ups are cancelled. You can rejoin any time.</p>
        <p><strong>Can I cancel auto-renewal?</strong><br />Yes, any time from My account. Your membership continues until the end of the paid year. Dues are non-refundable, with a narrow exception for documented medical emergencies at admin discretion.</p>
        <p><strong>Do I have to pay to try it out?</strong><br />No. Your first outing is free: create an account, sign the waiver, and sign up for one outing. After that you must join to attend more.</p>
      </div>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Cancelling and no-shows</h2>
        <p><strong>How do I cancel a sign-up?</strong><br />From My account or the outing page, up to 2 hours before the start (or a longer cut-off if the leader set one).</p>
        <p><strong>What counts as a no-show?</strong><br />Cancelling less than 2 hours before the start, or not showing up. No-shows are counted only after the leader marks attendance final.</p>
        <p><strong>What happens if I no-show too often?</strong><br />At 3 no-shows in a rolling year, an admin can remove you from the club for 12 months. You&apos;ll get a warning email after your second no-show.</p>
        <p><strong>What if the leader cancels?</strong><br />You&apos;ll be emailed, and your sign-up is removed. Leaders may cancel for weather or safety.</p>
        <p><strong>How does the waitlist work?</strong><br />If an outing is full, join the waitlist. When a spot opens, the next person on the list is emailed and has 24 hours (or until the outing starts, if sooner) to claim it.</p>
      </div>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>What to bring</h2>
        <p><strong>Hikes:</strong> sturdy footwear, water, and anything listed under “Required gear” on the outing.</p>
        <p><strong>Rides:</strong> a helmet (required), a spare tube, and water. Check the outing for the expected pace.</p>
        <p><strong>Check-in:</strong> stay signed in on your phone — check-in opens 30 minutes before the start and closes 5 minutes after. The leader can also check you in. Check-in requires a signed, current waiver.</p>
        <p><strong>Dogs, e-bikes, and weather policies:</strong> these are set by the club and will be posted here — ask the outing leader if you&apos;re unsure before signing up.</p>
      </div>
    </>
  );
}
