import { StackHandler } from "@stackframe/stack";
import { getStackServerApp, isAuthConfigured } from "@/lib/auth";

/** Neon Auth (Stack) handler — sign-in / sign-up / account routes. */
export default function StackHandlerPage(props: unknown) {
  const stackApp = getStackServerApp();
  if (!isAuthConfigured() || !stackApp) {
    return (
      <main style={{ padding: 24 }}>
        <h1>Sign-in is not configured yet</h1>
        <p>Set the Neon Auth keys (see README.md) to enable sign-in.</p>
      </main>
    );
  }
  return <StackHandler fullPage app={stackApp} routeProps={props} />;
}
