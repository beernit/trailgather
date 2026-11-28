/**
 * Keeps signed-in sessions fresh and completes emailed-link sign-in. Pages do
 * their own access checks, so visitors without a session pass straight through.
 */
import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";

export default function proxy(req: NextRequest) {
  const auth = getAuth();
  const hasSession =
    req.cookies.getAll().some((c) => c.name.includes("neon-auth")) ||
    req.nextUrl.searchParams.has("neon_auth_session_verifier");
  if (!auth || !hasSession) return NextResponse.next();
  return auth.middleware({ loginUrl: "/sign-in", publicRoutes: ["/sign-in"] })(req);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/auth|api/webhooks|api/cron).*)"],
};
