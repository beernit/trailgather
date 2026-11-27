/**
 * Neon Auth (powered by Stack Auth) wiring.
 *
 * Setup: create the Auth project in the Neon console, then set
 * NEXT_PUBLIC_STACK_PROJECT_ID, NEXT_PUBLIC_STACK_PUBLISHABLE_CLIENT_KEY
 * and STACK_SECRET_SERVER_KEY (see .env.example). The Stack app is created
 * lazily so the site builds and renders with a clear "sign-in not
 * configured" state when the keys are absent.
 *
 * Sign-in supports both username/password and emailed-link sign-in
 * (spec section 4); Stack provides both out of the box.
 */
import { StackServerApp } from "@stackframe/stack";

let cached: StackServerApp<true> | null = null;
let attempted = false;

export function isAuthConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_STACK_PROJECT_ID &&
      process.env.NEXT_PUBLIC_STACK_PUBLISHABLE_CLIENT_KEY &&
      process.env.STACK_SECRET_SERVER_KEY,
  );
}

/** Lazily create the Stack server app; null when Neon Auth is not configured. */
export function getStackServerApp(): StackServerApp<true> | null {
  if (!isAuthConfigured()) return null;
  if (!cached && !attempted) {
    attempted = true;
    try {
      cached = new StackServerApp({ tokenStore: "nextjs-cookie" });
    } catch (err) {
      console.error("[auth] failed to initialise Neon Auth (Stack):", err);
      cached = null;
    }
  }
  return cached;
}

/** Current signed-in user (id + email), or null. */
export async function getCurrentUser(): Promise<{ id: string; email: string | null } | null> {
  const app = getStackServerApp();
  if (!app) return null;
  try {
    const user = await app.getUser();
    if (!user) return null;
    return { id: user.id, email: user.primaryEmail ?? null };
  } catch {
    return null;
  }
}
