# TrailGather

TrailGather is a hiking and biking club website for eastern Pennsylvania and
New Jersey (trailgather.club). Members pay **$49/year**; outings are free.
This repository holds the production Next.js (App Router, TypeScript) build
of the club site, following the master spec — `trailgather-spec.md` (Draft 8)
in the club's working files.

> **Legacy prototype:** the original single-file HTML prototype (the earlier
> US-wide concept) is preserved under `legacy-trailgather/`. It is kept for
> reference only and is not part of the production site.

> **Build status:** verified Nov 27, 2026 — `npm install` and `npm run build`
> pass cleanly (Next.js 15.5.29, TypeScript strict). No environment variables
> are needed to build; without them the site runs in clearly-marked demo mode
> with two sample outings.

## What was scaffolded

**Pages** (all in `app/`):

| Page | Route |
|---|---|
| Home (next outings, Join button) | `/` |
| Outings (filters: type / state / county / date / difficulty) | `/outings` |
| Outing detail (map link, spots left, sign-up, route, roster, report a problem) | `/outings/[id]` |
| Join / Renew ($49/yr, profile fields, Stripe Checkout) | `/join` |
| My account (profile, badges, sign-ups, leader application) | `/account` |
| About & safety (rules, waiver, refund policy, privacy, contact) | `/about` |
| Check-in (QR code, ≤3 taps, live roster + waiver summary) | `/check-in?outing=&token=` |
| Leader dashboard (post outings, rosters, broadcast, route upload, finalize) | `/leader` |
| Admin dashboard (members, leader applications, promote, remove, badges) | `/admin` |
| FAQ | `/faq` |
| Sign-in (Neon Auth) | `/sign-in` |

**Auth** — Neon Auth (Stack): username/password **and** emailed-link sign-in.
See `lib/auth.ts` and `app/handler/[...stack]/page.tsx`.

**Membership & payments** — Stripe Checkout in subscription mode (yearly $49
Price) + Stripe Billing for auto-renewal. Webhook `POST /api/webhooks/stripe`
verifies the signature, records every event in `stripe_webhook_events` for
idempotency, and handles `checkout.session.completed`, `invoice.paid`,
`invoice.payment_failed` (5-day grace), `customer.subscription.updated`,
`customer.subscription.deleted`, `charge.refunded` (spec §3A). Member statuses:
`active`, `grace`, `lapsed`, `removed`, `no_membership_yet`.

**Database** — Neon Postgres. Migrations in `db/migrations/` (one file per
table: members, leader_applications, outings, signups, routes, payments,
messages, message_recipients, badges, member_badges, checkin_overrides,
stripe_webhook_events, waiver_versions, plus the starter-badge seed).
Apply with `npm run db:migrate` (needs `DATABASE_URL`).

**Features implemented**

- One free trial outing (account + waiver required; trial notice on the outing page)
- Capacity limits + waitlist with 24-hour claim (leader notified on accept/expire)
- Self check-in 30 min before to 5 min after (QR / button / leader, logged overrides),
  waiver required at check-in, leader live roster + waiver summary
- Leader broadcast to all sign-ups (site + email); member-to-leader private messaging
- Award badges: automatic from attended outings (first outing, 5/10/25/50 outings,
  50/100/250 miles, first time leading, clean year, multi-modal) + admin-awarded specials;
  badges show on profiles and next to names on rosters
- Leader applications (2-outing attendance requirement, admin approval; admin can
  promote any member at any time)
- No-show tracking: cancel up to 2h before (or the leader's longer cut-off) or it
  counts as a no-show; 3 in a rolling year means removable (12 months inactive)
- Route upload: GPX / TCX / FIT parsing (maximum info extracted — distance, climb,
  profile, start/end, duration, pace/speed), simplified GeoJSON, Leaflet map on
  OpenStreetMap tiles + SVG elevation profile, link-out fallback when a route
  can't be displayed on-site
- Outing photo (upload with default fallback), map link to the meeting place
  (Google Maps / Apple Maps)
- Email via Resend: receipts, confirmations, changes, cancellations, waitlist
  offers, grace reminders, join reminders for non-members, no-show warning after
  the 2nd no-show

## What is real vs stub

**Real (works end-to-end once credentials are set):** all pages and API routes
above, the Stripe webhook handlers, route-file parsing, badge evaluation,
no-show counting, waitlist offer/claim/expire, check-in enforcement, and the
Resend mailers.

**Stubs / needs configuration:**
- **No credentials are in this repo.** Everything runs in a clearly-marked
  demo mode (demo outings, "not configured" notices) until env vars are set.
- **File storage:** route files and photos are saved under `public/uploads/`
  for local development only. On Vercel the filesystem is read-only — wire
  Vercel Blob or Cloudflare R2 in `lib/storage.ts` (`STORAGE_PROVIDER`).
- **Email delivery** is a no-op (logged) until `RESEND_API_KEY` is set.
- **Join-reminder emails** for non-members are sent by the mailer helper; the
  recurring send schedule (how often, when they stop) is not yet wired to a
  cron — add it to the daily job or a Resend audience when ready.
- **Background jobs:** the daily grace→lapsed job is `/api/cron/daily`
  (protected by `CRON_SECRET`), scheduled in `vercel.json`.
- **Leader broadcast email** assumes Resend is configured; the on-site message
  is stored regardless.
- **Dogs / e-bikes / helmets / weather policies** are listed as TBD in the FAQ
  (the spec leaves them open).

## Setup

### 1. Local development

```bash
npm install
cp .env.example .env.local   # fill in the values below
npm run db:migrate           # creates the tables (needs DATABASE_URL)
npm run dev                  # http://localhost:3000
```

### 2. Neon (database)

1. Create a Neon project (AWS us-east-1) and a database, e.g. `trailgather`.
2. Copy the pooled connection string into `DATABASE_URL`.
3. Run `npm run db:migrate`.
4. Create the first admin by hand after the first sign-in:
   `UPDATE members SET role = 'admin' WHERE email = 'you@example.com';`

**Publish the waiver.** Sign-up stays closed until a waiver exists. After your
lawyer approves the text, add it (the newest row is the current version, and
members must sign each new version):

```sql
INSERT INTO waiver_versions (version, content)
VALUES ('1', 'PASTE THE APPROVED WAIVER TEXT HERE');
```

Outing times are entered and shown as US Eastern time.

### 3. Neon Auth (sign-in)

1. In the Neon console, open **Auth** and create an Auth project for the
   TrailGather project (Neon Auth is powered by Stack Auth).
2. Copy the Project ID, publishable client key, and secret server key into
   `NEXT_PUBLIC_STACK_PROJECT_ID`, `NEXT_PUBLIC_STACK_PUBLISHABLE_CLIENT_KEY`,
   `STACK_SECRET_SERVER_KEY` (and `NEON_AUTH_PROJECT_ID`).
3. In the Auth project settings, set the allowed redirect / callback URLs to
   `http://localhost:3000/handler/*` (dev) and
   `https://trailgather.club/handler/*` (production).
4. Sign-in supports username/password and emailed-link sign-in out of the box.

### 4. Stripe (membership payments)

1. Create a Stripe account; **start in test mode**, switch to live later.
2. Create a Product "TrailGather Membership" with a **recurring yearly
   $49.00** Price; copy the Price id into `STRIPE_MEMBERSHIP_PRICE_ID`.
3. Copy the secret key into `STRIPE_SECRET_KEY` and the publishable key into
   `STRIPE_PUBLISHABLE_KEY`.
4. Create a webhook endpoint: Stripe Dashboard → Developers → Webhooks →
   **Add endpoint** `https://trailgather.club/api/webhooks/stripe`, listening
   to `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`,
   `customer.subscription.updated`, `customer.subscription.deleted`,
   `charge.refunded`. Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.
5. Use Stripe's test clocks and the CLI (`stripe listen --forward-to
   localhost:3000/api/webhooks/stripe`) to test locally.
6. Optional but recommended: configure the Stripe Customer Portal so members
   can update their card (the grace flow links to `/join`, which starts a new
   Checkout; the portal is the smoother path).

### 5. Resend (email)

1. Create a Resend account and API key → `RESEND_API_KEY`.
2. Add and verify the sending domain **trailgather.club** (Resend → Domains):
   add the SPF, DKIM, and DMARC records it gives you to the domain's DNS.
3. Set `EMAIL_FROM=noreply@trailgather.club` (must be on the verified domain).

### 6. Vercel (hosting)

1. Import this repository in Vercel (Framework Preset: Next.js).
2. Set the environment variables from `.env.example` (production values).
3. Set `CRON_SECRET` in Vercel env vars. `vercel.json` runs
   `/api/cron/daily` once a day (09:00 UTC), and Vercel sends the secret itself.
4. Deploy. The first deploy will be in demo mode until the env vars are set.

### 7. trailgather.club DNS

In the domain's DNS (Spaceship or your registrar):

| Record | Value |
|---|---|
| `A` / `ALIAS` `@` | Vercel's apex IP / `cname.vercel-dns.com` (per Vercel's domain setup) |
| `CNAME` `www` | `cname.vercel-dns.com` |
| `TXT` / `MX` / `CNAME` for Resend | As given by Resend's domain verification |
| `TXT` `_dmarc` | DMARC record from Resend |

Then add `trailgather.club` (and `www.trailgather.club`) in Vercel →
Settings → Domains and let Vercel provision HTTPS.

## Scripts

- `npm run dev` — local dev server
- `npm run build` / `npm start` — production build / serve
- `npm run lint` — ESLint
- `npm run db:migrate` — apply `db/migrations/*.sql` in order
