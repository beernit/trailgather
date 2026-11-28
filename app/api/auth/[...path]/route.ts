/** Proxies sign-in requests to the Neon Auth server. */
import { NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/lib/auth";

type Context = { params: Promise<{ path: string[] }> };
type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

function forward(method: Method) {
  return (req: NextRequest, ctx: Context) => {
    const auth = getAuth();
    if (!auth) return NextResponse.json({ error: "Sign-in is not configured" }, { status: 501 });
    return auth.handler()[method](req, ctx);
  };
}

export const GET = forward("GET");
export const POST = forward("POST");
export const PUT = forward("PUT");
export const PATCH = forward("PATCH");
export const DELETE = forward("DELETE");
