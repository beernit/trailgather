import { SignIn } from "@stackframe/stack";
import { getStackServerApp, isAuthConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Sign-in (Neon Auth / Stack). Supports both username/password and
 * emailed-link sign-in. When Neon Auth is not configured yet, this page
 * explains what is missing instead of crashing.
 */
export default function SignInPage() {
  const stackApp = getStackServerApp();
  if (!isAuthConfigured() || !stackApp) {
    return (
      <>
        <h1>Sign in</h1>
        <div className="notice amber">
          Sign-in is not configured yet. Set the Neon Auth keys
          (NEXT_PUBLIC_STACK_PROJECT_ID, NEXT_PUBLIC_STACK_PUBLISHABLE_CLIENT_KEY,
          STACK_SECRET_SERVER_KEY) — see README.md.
        </div>
      </>
    );
  }
  return (
    <>
      <h1>Sign in</h1>
      <p className="muted">Use your username and password, or get a sign-in link by email.</p>
      <SignIn />
    </>
  );
}
