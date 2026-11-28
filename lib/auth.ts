/**
 * Neon Auth (Managed Better Auth) wiring.
 *
 * Needs NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET (32+ characters). The
 * instance is created lazily so the site builds and renders a clear "sign-in
 * not configured" state without them.
 *
 * Sign-in supports email + password and an emailed link (spec section 4).
 */
import { createNeonAuth } from "@neon/auth/next/server";

type NeonAuthInstance = ReturnType<typeof createNeonAuth>;
let cached: NeonAuthInstance | null = null;

export function isAuthConfigured(): boolean {
  return Boolean(
    process.env.NEON_AUTH_BASE_URL && (process.env.NEON_AUTH_COOKIE_SECRET?.length ?? 0) >= 32,
  );
}

export function getAuth(): NeonAuthInstance | null {
  if (!isAuthConfigured()) return null;
  cached ??= createNeonAuth({
    baseUrl: process.env.NEON_AUTH_BASE_URL!,
    // "lax" so the session survives arriving from an emailed link or Stripe.
    cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET!, sameSite: "lax" },
  });
  return cached;
}

/** Current signed-in user (id + email), or null. */
export async function getCurrentUser(): Promise<{ id: string; email: string | null } | null> {
  const auth = getAuth();
  if (!auth) return null;
  try {
    const { data } = await auth.getSession();
    return data?.user ? { id: data.user.id, email: data.user.email ?? null } : null;
  } catch {
    return null;
  }
}
