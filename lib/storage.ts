/**
 * File storage for route files and outing photos (spec section 9).
 *
 * v1: local development writes under public/uploads/ and returns a public URL.
 * Production (Vercel) has a read-only filesystem — wire Vercel Blob or
 * Cloudflare R2 here and set STORAGE_PROVIDER=blob|r2. Until then, uploads
 * are parsed (route files) or fall back to the default image (photos) and
 * the gap is logged, never silently swallowed.
 */
import { promises as fs } from "fs";
import path from "path";

export interface StoredFile {
  url: string;
  key: string;
}

function sanitise(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
}

export async function saveUpload(
  file: File,
  prefix: "routes" | "photos",
): Promise<StoredFile | null> {
  const provider = process.env.STORAGE_PROVIDER;
  if (provider && provider !== "local") {
    // TODO: implement Vercel Blob / R2 upload here. Returning null keeps the
    // caller honest: route data is still parsed and stored; photos fall back
    // to the default image.
    console.warn(`[storage] provider "${provider}" is not implemented yet; upload skipped.`);
    return null;
  }
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const key = `${prefix}/${Date.now()}-${sanitise(file.name)}`;
    const dest = path.join(process.cwd(), "public", "uploads", key);
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.writeFile(dest, buf);
    return { url: `/uploads/${key}`, key };
  } catch (err) {
    console.error("[storage] failed to save upload:", err);
    return null;
  }
}
