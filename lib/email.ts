/**
 * Email helpers via Resend (spec section 4).
 * Every helper is a no-op (logged) when RESEND_API_KEY is not configured,
 * so the site still runs locally without credentials.
 */
import { Resend } from "resend";

let cached: Resend | null = null;

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

function getResend(): Resend | null {
  if (!isEmailConfigured()) return null;
  if (!cached) cached = new Resend(process.env.RESEND_API_KEY as string);
  return cached;
}

export function emailFrom(): string {
  return process.env.EMAIL_FROM ?? "noreply@travelgather.club";
}

export interface EmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail(input: EmailInput): Promise<void> {
  const resend = getResend();
  if (!resend) {
    console.log(`[email:unconfigured] to=${input.to} subject=${input.subject}`);
    return;
  }
  await resend.emails.send({
    from: emailFrom(),
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: input.text,
  });
}

const wrap = (title: string, body: string) =>
  `<div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;color:#14221B">
     <h2 style="color:#1B6B4A">${title}</h2>${body}
     <hr/><p style="font-size:12px;color:#51655B">TravelGather · travelgather.club</p></div>`;

export const mailers = {
  receipt: (to: string, amount: string) =>
    sendEmail({
      to,
      subject: "TravelGather membership receipt — $49",
      html: wrap("Welcome to TravelGather!", `<p>Your $49 annual membership is active. ${amount}</p><p>Membership runs for 12 months from today and renews automatically. You can cancel auto-renewal any time from My account; your membership continues until the end of the paid year.</p>`),
    }),

  outingConfirmation: (to: string, outingTitle: string, startsAt: string) =>
    sendEmail({
      to,
      subject: `You're signed up: ${outingTitle}`,
      html: wrap("You're signed up!", `<p><strong>${outingTitle}</strong><br/>${startsAt}</p><p>You can cancel up to 2 hours before the start. Cancelling later, or not showing up, counts as a no-show.</p>`),
    }),

  outingCancelled: (to: string, outingTitle: string) =>
    sendEmail({
      to,
      subject: `Outing cancelled: ${outingTitle}`,
      html: wrap("Outing cancelled", `<p><strong>${outingTitle}</strong> has been cancelled by the leader. Your sign-up has been removed.</p>`),
    }),

  outingChanged: (to: string, outingTitle: string, summary: string) =>
    sendEmail({
      to,
      subject: `Outing updated: ${outingTitle}`,
      html: wrap("Outing updated", `<p><strong>${outingTitle}</strong> changed:</p><p>${summary}</p><p>Check the outing page for the latest details.</p>`),
    }),

  waitlistOffer: (to: string, outingTitle: string, claimUrl: string) =>
    sendEmail({
      to,
      subject: `A spot opened up: ${outingTitle}`,
      html: wrap("A spot opened up!", `<p>A spot opened on <strong>${outingTitle}</strong>. You have 24 hours (or until the outing starts, if sooner) to claim it:</p><p><a href="${claimUrl}">Claim your spot</a></p>`),
    }),

  waitlistExpired: (to: string, outingTitle: string) =>
    sendEmail({
      to,
      subject: `Waitlist offer expired: ${outingTitle}`,
      html: wrap("Waitlist offer expired", `<p>Your offer for <strong>${outingTitle}</strong> expired unclaimed. You'll stay on the waitlist if the outing is still full.</p>`),
    }),

  graceReminder: (to: string, graceEnds: string) =>
    sendEmail({
      to,
      subject: "Action needed: your TravelGather renewal payment failed",
      html: wrap("Your renewal payment failed", `<p>Your annual membership renewal could not be charged. You have a 5-day grace period (until ${graceEnds}) to update your payment method. After that, your membership lapses and future outing sign-ups are cancelled.</p><p><a href="${process.env.NEXT_PUBLIC_APP_URL ?? ""}/join">Update payment</a></p>`),
    }),

  graceFinal: (to: string) =>
    sendEmail({
      to,
      subject: "Your TravelGather membership has lapsed",
      html: wrap("Membership lapsed", `<p>Your 5-day grace period ended without a successful payment, so your membership has lapsed and future outing sign-ups were cancelled. You can rejoin any time from the Join page.</p>`),
    }),

  joinReminder: (to: string, firstName: string) =>
    sendEmail({
      to,
      subject: "Your free trial outing is waiting — join TravelGather",
      html: wrap(`Hi ${firstName}, ready for the next one?`, `<p>You tried a TravelGather outing on us. Join for $49/year and sign up for as many hikes and rides as you like — no outing fees, ever.</p><p><a href="${process.env.NEXT_PUBLIC_APP_URL ?? ""}/join">Join TravelGather — $49/year</a></p>`),
    }),

  noShowWarning: (to: string, count: number) =>
    sendEmail({
      to,
      subject: "TravelGather: no-show warning",
      html: wrap("A note about no-shows", `<p>You now have ${count} no-show${count === 1 ? "" : "s"} in the last year. At 3 no-shows in a rolling year, an admin can remove you from the club for 12 months. Remember: you can cancel up to 2 hours before an outing starts without it counting as a no-show.</p>`),
    }),

  leaderApplication: (to: string, applicantName: string) =>
    sendEmail({
      to,
      subject: `New leader application: ${applicantName}`,
      html: wrap("New leader application", `<p>${applicantName} applied to become a leader. Review it in the Admin dashboard.</p>`),
    }),

  broadcast: (to: string, outingTitle: string, body: string) =>
    sendEmail({
      to,
      subject: `Update on ${outingTitle}`,
      html: wrap(`Update on ${outingTitle}`, `<p>${body}</p>`),
    }),

  memberMessage: (to: string, outingTitle: string, fromName: string) =>
    sendEmail({
      to,
      subject: `New message about ${outingTitle}`,
      html: wrap("New message", `<p>${fromName} sent you a message about <strong>${outingTitle}</strong>. Read and reply on the site.</p>`),
    }),
};
