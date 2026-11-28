"use server";

import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { appUrl } from "@/lib/stripe";

const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const back = (query: string): never => redirect(`/sign-in?${query}`);
const fail = (message?: string) => back(`error=${encodeURIComponent(message || "That did not work. Try again.")}`);

function requireAuth() {
  return getAuth() ?? fail("Sign-in is not configured yet.");
}

export async function signInWithPassword(form: FormData) {
  const { error } = await requireAuth().signIn.email({
    email: field(form, "email"),
    password: String(form.get("password") ?? ""),
  });
  if (error) fail(error.message);
  redirect("/account");
}

export async function createAccount(form: FormData) {
  const { error } = await requireAuth().signUp.email({
    email: field(form, "email"),
    password: String(form.get("password") ?? ""),
    name: field(form, "name"),
  });
  if (error) fail(error.message);
  redirect("/join");
}

export async function emailLink(form: FormData) {
  // The method exists at runtime but is missing from the package's types.
  const signIn = requireAuth().signIn as unknown as {
    magicLink(input: { email: string; callbackURL: string }): Promise<{ error: { message?: string } | null }>;
  };
  const { error } = await signIn.magicLink({
    email: field(form, "email"),
    callbackURL: `${appUrl()}/account`,
  });
  if (error) fail(error.message);
  back("sent=1");
}

export async function signOut() {
  await requireAuth().signOut();
  redirect("/");
}
