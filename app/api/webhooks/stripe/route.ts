/**
 * POST /api/webhooks/stripe — Stripe webhook endpoint (spec 3A).
 * Verifies the Stripe signature, records every event for idempotency
 * (stripe_webhook_events), and handles: checkout.session.completed,
 * invoice.paid, invoice.payment_failed (5-day grace), customer.subscription.updated,
 * customer.subscription.deleted, charge.refunded.
 */
import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { getDb, isDbConfigured } from "@/lib/db";
import { mailers } from "@/lib/email";
import { graceEndsAt } from "@/lib/membership";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function findMemberByStripe(db: any, customerId: string | null, subscriptionId: string | null) {
  if (customerId) {
    const rows = await db`SELECT * FROM members WHERE stripe_customer_id = ${customerId} LIMIT 1`;
    if (rows.length) return rows[0];
  }
  if (subscriptionId) {
    const rows = await db`SELECT * FROM members WHERE stripe_subscription_id = ${subscriptionId} LIMIT 1`;
    if (rows.length) return rows[0];
  }
  return null;
}

export async function POST(req: NextRequest) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) {
    return NextResponse.json(
      { error: "Stripe webhook is not configured (STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET)" },
      { status: 501 },
    );
  }

  const rawBody = await req.text();
  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing stripe-signature" }, { status: 400 });

  let event: any;
  try {
    event = await stripe.webhooks.constructEventAsync(rawBody, signature, secret);
  } catch (err: any) {
    console.error("[webhook] signature verification failed:", err.message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const db = isDbConfigured() ? getDb() : null;
  if (db) {
    // Idempotency: process each event.id only once.
    const seen = await db`SELECT 1 FROM stripe_webhook_events WHERE event_id = ${event.id} LIMIT 1`;
    if (seen.length > 0) return NextResponse.json({ received: true, duplicate: true });
    await db`
      INSERT INTO stripe_webhook_events (event_id, event_type, payload)
      VALUES (${event.id}, ${event.type}, ${JSON.stringify(event)}::jsonb)
    `;
  } else {
    console.warn("[webhook] DATABASE_URL not configured; event logged only:", event.type, event.id);
    return NextResponse.json({ received: true, stored: false });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        const memberId = session.metadata?.member_id as string | undefined;
        const customerId = session.customer as string | null;
        const subscriptionId = session.subscription as string | null;
        let member = null;
        if (memberId) {
          const rows = await db`SELECT * FROM members WHERE id = ${memberId} LIMIT 1`;
          member = rows[0] ?? null;
        }
        if (!member) member = await findMemberByStripe(db, customerId, subscriptionId);
        if (!member) {
          console.error("[webhook] checkout.session.completed: no member found", { memberId, customerId });
          break;
        }
        let periodEnd: Date | null = null;
        if (subscriptionId) {
          const sub: any = await stripe.subscriptions.retrieve(subscriptionId);
          periodEnd = new Date(sub.current_period_end * 1000);
        }
        await db`
          UPDATE members
          SET stripe_customer_id = ${customerId}, stripe_subscription_id = ${subscriptionId},
              status = 'active',
              membership_expires_at = ${periodEnd ? periodEnd.toISOString() : null},
              grace_started_at = NULL
          WHERE id = ${member.id}
        `;
        await db`
          INSERT INTO payments (member_id, kind, amount_cents, stripe_session_id, stripe_subscription_id, status)
          VALUES (${member.id}, 'dues', ${session.amount_total ?? 4900}, ${session.id}, ${subscriptionId}, 'succeeded')
        `;
        await mailers.receipt(member.email, "$49.00");
        break;
      }

      case "invoice.paid": {
        const invoice = event.data.object;
        const subscriptionId = (invoice as any).subscription as string | null;
        const member = await findMemberByStripe(db, (invoice as any).customer as string, subscriptionId);
        if (!member) break;
        let periodEnd: Date | null = null;
        if (subscriptionId) {
          const sub: any = await stripe.subscriptions.retrieve(subscriptionId);
          periodEnd = new Date(sub.current_period_end * 1000);
        }
        await db`
          UPDATE members
          SET status = 'active',
              membership_expires_at = ${periodEnd ? periodEnd.toISOString() : null},
              grace_started_at = NULL
          WHERE id = ${member.id}
        `;
        await db`
          INSERT INTO payments (member_id, kind, amount_cents, stripe_invoice_id, stripe_subscription_id, status)
          VALUES (${member.id}, 'dues', ${invoice.amount_paid ?? 4900}, ${invoice.id}, ${subscriptionId}, 'succeeded')
          ON CONFLICT DO NOTHING
        `;
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object;
        const subscriptionId = (invoice as any).subscription as string | null;
        const member = await findMemberByStripe(db, (invoice as any).customer as string, subscriptionId);
        if (!member) break;
        const now = new Date();
        await db`
          UPDATE members SET status = 'grace', grace_started_at = ${now.toISOString()}
          WHERE id = ${member.id}
        `;
        const ends = graceEndsAt(now.toISOString());
        await mailers.graceReminder(
          member.email,
          ends ? ends.toLocaleDateString("en-US", { month: "long", day: "numeric" }) : "in 5 days",
        );
        break;
      }

      case "customer.subscription.updated": {
        const sub = event.data.object;
        const member = await findMemberByStripe(db, sub.customer as string, sub.id as string);
        if (!member) break;
        const periodEnd = new Date(sub.current_period_end * 1000);
        await db`
          UPDATE members
          SET stripe_subscription_id = ${sub.id},
              membership_expires_at = ${periodEnd.toISOString()}
          WHERE id = ${member.id}
        `;
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object;
        const member = await findMemberByStripe(db, sub.customer as string, sub.id as string);
        if (!member) break;
        // Do NOT revoke membership immediately; it continues until membership_expires_at.
        await db`
          UPDATE members SET stripe_subscription_id = NULL WHERE id = ${member.id}
        `;
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object;
        // Rare: dues are non-refundable except admin-approved medical refunds.
        // Record it; the admin adjusts the membership end date if appropriate.
        const rows = await db`
          SELECT member_id FROM payments WHERE stripe_session_id = ${charge.payment_intent ?? ""} LIMIT 1
        `;
        const memberId = (rows as { member_id: string }[])[0]?.member_id;
        if (memberId) {
          await db`
            INSERT INTO payments (member_id, kind, amount_cents, status)
            VALUES (${memberId}, 'dues', ${-Math.abs(charge.amount_refunded ?? 0)}, 'refunded')
          `;
        }
        console.warn("[webhook] charge.refunded recorded:", charge.id);
        break;
      }

      default:
        console.log("[webhook] unhandled event type:", event.type);
    }

    if (db) {
      await db`UPDATE stripe_webhook_events SET processed_at = NOW() WHERE event_id = ${event.id}`;
    }
  } catch (err) {
    console.error("[webhook] handler error for", event.type, err);
    // Return 200 anyway for idempotency-recorded events to avoid Stripe
    // retry storms; the error is logged for the admin to reconcile.
    return NextResponse.json({ received: true, handler_error: true });
  }

  return NextResponse.json({ received: true });
}
