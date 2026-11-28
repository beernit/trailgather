import { isAuthConfigured } from "@/lib/auth";
import { createAccount, emailLink, signInWithPassword } from "./actions";

export const dynamic = "force-dynamic";

/** Sign in or create an account: email + password, or an emailed link. */
export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const query = await searchParams;
  if (!isAuthConfigured()) {
    return (
      <>
        <h1>Sign in</h1>
        <div className="notice amber">Sign-in is not configured yet. See README.md.</div>
      </>
    );
  }
  return (
    <>
      <h1>Sign in</h1>
      {query.error && <div className="notice danger">{query.error}</div>}
      {query.sent === "1" && <div className="notice ok">Check your email for a sign-in link.</div>}

      <div className="card">
        <h2 style={{ marginTop: 0 }}>With your password</h2>
        <form action={signInWithPassword}>
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required autoComplete="email" />
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" required autoComplete="current-password" />
          <button className="btn" type="submit">Sign in</button>
        </form>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>With an emailed link</h2>
        <form action={emailLink}>
          <label htmlFor="link-email">Email</label>
          <input id="link-email" name="email" type="email" required autoComplete="email" />
          <button className="btn secondary" type="submit">Email me a link</button>
        </form>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>New here? Create an account</h2>
        <form action={createAccount}>
          <label htmlFor="name">Name</label>
          <input id="name" name="name" required autoComplete="name" />
          <label htmlFor="new-email">Email</label>
          <input id="new-email" name="email" type="email" required autoComplete="email" />
          <label htmlFor="new-password">Password (8 characters or more)</label>
          <input id="new-password" name="password" type="password" required minLength={8} autoComplete="new-password" />
          <button className="btn secondary" type="submit">Create account</button>
        </form>
      </div>
    </>
  );
}
