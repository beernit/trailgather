# TrailGather

Prototype website for a US-wide hiking and cycling meetup platform: browse outings, RSVP with a waiver and emergency contact, membership ($79/year or $7.99/month), and organizer tools (roster, check-in, show-up report).

- `index.html` is the whole site: one static file, no build step.

The prototype keeps all data in the visitor's browser (localStorage). Checkout is recorded, not charged, and there is no server yet. Strava, AllTrails and RideWithGPS pulls, real payments and real login are the next build steps.

## Deploy

Static site. On Vercel, set Framework Preset to "Other" and leave the build and output settings empty.
