/**
 * Fields that moved in Stripe's 2025-03-31 "basil" API. Webhook payloads use
 * the endpoint's API version, so the older locations are accepted as well.
 */

/** Period end now lives on each subscription item. */
export function subscriptionPeriodEnd(sub: any): Date {
  const ends: number[] = (sub?.items?.data ?? [])
    .map((item: any) => item.current_period_end)
    .filter((n: unknown) => typeof n === "number");
  const end = ends.length ? Math.max(...ends) : sub?.current_period_end;
  if (typeof end !== "number") throw new Error(`No period end on subscription ${sub?.id}`);
  return new Date(end * 1000);
}

/** An invoice's subscription now sits under parent.subscription_details. */
export function invoiceSubscriptionId(invoice: any): string | null {
  const ref = invoice?.parent?.subscription_details?.subscription ?? invoice?.subscription;
  return (typeof ref === "string" ? ref : ref?.id) ?? null;
}
