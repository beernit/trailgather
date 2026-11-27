/**
 * Neon Postgres client (serverless driver).
 * All access goes through getDb(), which returns null when DATABASE_URL is
 * not configured, so pages and API routes can render a clearly-marked demo
 * fallback instead of crashing the build or the page.
 */
import { neon } from "@neondatabase/serverless";

/**
 * Query function type: template-tag calls return the result rows as any[].
 * (The driver's own return type is a union that makes `.length` / indexing
 * awkward under `strict`; the runtime value is always the rows array for
 * the template-tag form used throughout this codebase.)
 */
export type NeonQueryFn = (
  strings: TemplateStringsArray,
  ...values: unknown[]
) => Promise<any[]>;

let cached: NeonQueryFn | null = null;

export function isDbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

/**
 * Returns the Neon query function. Throws when DATABASE_URL is not set —
 * every call site checks isDbConfigured() first, so this is unreachable in
 * the demo path. (The non-null return type keeps `strict` mode happy.)
 */
export function getDb(): NeonQueryFn {
  if (!isDbConfigured()) {
    throw new Error("DATABASE_URL is not configured");
  }
  if (!cached) cached = neon(process.env.DATABASE_URL as string) as unknown as NeonQueryFn;
  return cached;
}

/** Throw a typed error when the database is required but not configured. */
export function requireDb(): NeonQueryFn {
  try {
    return getDb();
  } catch {
    const err = new Error("DATABASE_URL is not configured");
    (err as Error & { code: string }).code = "DB_NOT_CONFIGURED";
    throw err;
  }
}
