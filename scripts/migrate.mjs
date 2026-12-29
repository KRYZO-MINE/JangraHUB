import { createClient } from "@libsql/client/web";
import { readFileSync, readdirSync } from "node:fs";
const envVal = (suffix) => {
  if (process.env[suffix]) return process.env[suffix];
  const key = Object.keys(process.env).find(
    (k) => k.endsWith("_" + suffix) && process.env[k],
  );
  return key ? process.env[key] : undefined;
};
const url = envVal("TURSO_DATABASE_URL");
const authToken = envVal("TURSO_AUTH_TOKEN");
if (!url || !authToken)
  throw Error("Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN first");
const c = createClient({ url, authToken });
await c.execute(
  "CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY)",
);
for (const file of readdirSync("drizzle")
  .filter((x) => x.endsWith(".sql"))
  .sort()) {
  const done = await c.execute({
    sql: "SELECT 1 FROM migrations WHERE name=?",
    args: [file],
  });
  if (done.rows.length) continue;
  const sql = readFileSync("drizzle/" + file, "utf8")
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean);
  await c.batch(
    [...sql, { sql: "INSERT INTO migrations VALUES (?)", args: [file] }],
    "write",
  );
  console.log("Applied", file);
}
c.close();
console.log("Schema up to date");
