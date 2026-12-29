import {
  createClient,
  type Client,
  type InStatement,
} from "@libsql/client/web";
import { put, head } from "@vercel/blob";
import type { Secrets } from "./gateways";
let cached: Client | undefined;
function envVal(suffix: string) {
  if (process.env[suffix]) return process.env[suffix];
  const key = Object.keys(process.env).find(
    (k) => k.endsWith("_" + suffix) && process.env[k],
  );
  return key ? process.env[key] : undefined;
}
function client() {
  const url = envVal("TURSO_DATABASE_URL");
  const authToken = envVal("TURSO_AUTH_TOKEN");
  if (!url || !authToken)
    throw Error("Set Turso database variables");
  return (cached ??= createClient({ url, authToken }));
}
class Query {
  constructor(
    readonly sql: string,
    readonly args: (string | number | null)[] = [],
  ) {}
  bind(...args: (string | number | null)[]) {
    return new Query(this.sql, args);
  }
  async all<T = Record<string, unknown>>() {
    const { rows } = await client().execute({ sql: this.sql, args: this.args });
    return { results: rows as unknown as T[] };
  }
  async run() {
    const result = await client().execute({ sql: this.sql, args: this.args });
    return { meta: { changes: result.rowsAffected } };
  }
  async first<T = Record<string, unknown>>(key?: string): Promise<T | null> {
    const { rows } = await client().execute({ sql: this.sql, args: this.args });
    if (!rows.length) return null;
    return (key ? rows[0][key] : rows[0]) as T;
  }
}
const DB = {
  prepare: (sql: string) => new Query(sql),
  async batch(queries: Query[]) {
    const results = await client().batch(
      queries.map(({ sql, args }) => ({ sql, args })),
      "write",
    );
    return results.map((res) => ({
      meta: { changes: res.rowsAffected },
      results: res.rows,
    }));
  },
};
const BUCKET = {
  async put(
    key: string,
    buf: ArrayBuffer,
    opts: { httpMetadata: { contentType: string } },
  ) {
    await put("products/" + key, Buffer.from(buf), {
      access: "public",
      addRandomSuffix: false,
      contentType: opts.httpMetadata.contentType,
    });
  },
  async get(key: string) {
    try {
      const meta = await head("products/" + key);
      const r = await fetch(meta.url, { cache: "no-store" });
      if (!r.ok) return null;
      return { httpMetadata: { contentType: meta.contentType }, body: r.body };
    } catch {
      return null;
    }
  },
};
export const env = {
  DB,
  BUCKET,
  ADMIN_EMAIL: process.env.ADMIN_EMAIL,
  PAYMENT_MODE: process.env.PAYMENT_MODE,
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID,
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET,
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET,
  CASHFREE_APP_ID: process.env.CASHFREE_APP_ID,
  CASHFREE_SECRET_KEY: process.env.CASHFREE_SECRET_KEY,
};
