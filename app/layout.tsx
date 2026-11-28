import type { Metadata } from "next";
import { StackProvider } from "@stackframe/stack";
import "./globals.css";
import Nav from "@/components/Nav";
import GraceBanner from "@/components/GraceBanner";
import { getStackServerApp, getCurrentUser, isAuthConfigured } from "@/lib/auth";
import { getDb, isDbConfigured } from "@/lib/db";
import { formatClubDate } from "@/lib/time";

export const metadata: Metadata = {
  title: "TrailGather — Hiking & Biking Club",
  description:
    "TrailGather is a hiking and biking club for eastern Pennsylvania and New Jersey. $49/year, no outing fees.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Grace banner: only when auth + DB are configured and the signed-in member is in grace.
  let graceEnds: string | null = null;
  try {
    if (isAuthConfigured() && isDbConfigured()) {
      const user = await getCurrentUser();
      if (user) {
        const db = getDb();
        const rows = await db`
          SELECT grace_started_at FROM members WHERE id = ${user.id} AND status = 'grace' LIMIT 1
        `;
        const started = (rows as { grace_started_at: string }[])[0]?.grace_started_at;
        if (started) {
          const end = new Date(started);
          end.setDate(end.getDate() + 5);
          graceEnds = formatClubDate(end, { month: "long", day: "numeric" });
        }
      }
    }
  } catch {
    graceEnds = null;
  }

  const stackApp = getStackServerApp();
  const body = (
    <>
      <Nav />
      {graceEnds && <GraceBanner graceEnds={graceEnds} />}
      <main>
        <div className="container">{children}</div>
      </main>
      <footer>
        <div className="container">
          TrailGather · Hiking &amp; biking club for eastern PA + NJ · $49/year, no
          outing fees · <a href="/about">About &amp; safety</a> ·{" "}
          <a href="/faq">FAQ</a>
        </div>
      </footer>
    </>
  );

  return (
    <html lang="en">
      <body>
        {stackApp ? (
          <StackProvider app={stackApp}>{body}</StackProvider>
        ) : (
          body
        )}
      </body>
    </html>
  );
}
