import Link from "next/link";

/** Persistent banner shown on every page while a member is in the 5-day grace period (spec 3). */
export default function GraceBanner({ graceEnds }: { graceEnds: string }) {
  return (
    <div className="grace-banner" role="alert">
      Your membership renewal payment failed. Update your payment method by{" "}
      {graceEnds} or your membership will lapse.{" "}
      <Link href="/join">Update payment</Link>
    </div>
  );
}
