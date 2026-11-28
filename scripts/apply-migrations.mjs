// Applies db/migrations/*.sql in filename order against DATABASE_URL.
// Usage: DATABASE_URL=... npm run db:migrate
// Requires the dependencies to be installed (`npm install`).
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";
import { splitSql } from "./split-sql.mjs";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "db", "migrations");
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
const sql = neon(databaseUrl);
const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
for (const file of files) {
  const contents = await readFile(path.join(dir, file), "utf-8");
  console.log(`Applying ${file} ...`);
  for (const statement of splitSql(contents)) await sql.query(statement);
}
console.log(`Done — ${files.length} migration(s) applied.`);
