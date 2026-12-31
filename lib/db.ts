import { env } from "./runtime";
import { cache } from "react";
import { getShopUser } from "./auth";
import { defaults, type Settings, type Product, type Order } from "./catalog";
import { seed } from "./seed";
export const db = () => env.DB;
export async function auth() {
  const u = await getShopUser();
  if (!u) return null;
  const admin = Boolean(
    env.ADMIN_EMAIL &&
      u.email.toLowerCase() === env.ADMIN_EMAIL.trim().toLowerCase(),
  );
  return { name: u.displayName, email: u.email, admin, uid: u.userId };
}
export const brandLogos = cache(
  async () =>
    (
      await db()
        .prepare("SELECT brand,image FROM brand_logos ORDER BY brand")
        .all<{ brand: string; image: string }>()
    ).results,
);
export const catalog = cache(async (all = false): Promise<Product[]> => {
  const d = db(),
    query = d.prepare(
      "SELECT * FROM products " +
        (all ? "" : "WHERE active=1") +
        " ORDER BY rowid",
    );
  const [initial, library] = await Promise.all([
    query.all<Product>(),
    brandLogos(),
  ]);
  let list = initial.results;
  if (
    !list.length &&
    !(await d.prepare("SELECT 1 FROM products LIMIT 1").first())
  ) {
    await d.batch(
      seed.map((p) =>
        d
          .prepare(
            "INSERT OR IGNORE INTO products(id,name,brand,category,image,description,specs,price,mrp,stock) VALUES (?,?,?,?,?,?,?,?,?,?)",
          )
          .bind(
            p.id,
            p.name,
            p.brand,
            p.category,
            p.image,
            p.description,
            p.specs,
            p.price,
            p.mrp,
            p.stock,
          ),
      ),
    );
    list = (await query.all<Product>()).results;
  }
  const images = new Map(
    library.map((row) => [row.brand.toLowerCase(), row.image]),
  );
  return list.map((row) => ({
    ...row,
    brandLogo: images.get(row.brand.toLowerCase()) || "",
  }));
});
export const settings = cache(async (): Promise<Settings> => {
  const data = await db()
    .prepare("SELECT data FROM settings WHERE id=1")
    .first<string>("data");
  return data ? { ...defaults, ...JSON.parse(data) } : defaults;
});
export async function orderList(uid?: string) {
  const cols =
    "id,customer,email,phone,address,city,state,pin,lines,total,created,status,tracking,gateway,paymentRef,paymode,coupon,savings,shippingLock";
  const q = db().prepare(
    "SELECT " +
      cols +
      " FROM orders " +
      (uid ? "WHERE owner=? " : "") +
      "ORDER BY created DESC",
  );
  const rows = (
    await (uid ? q.bind(uid) : q).all<
      Omit<Order, "lines"> & { lines: string }
    >()
  ).results;
  return rows.map((o) => ({ ...o, lines: JSON.parse(o.lines) })) as Order[];
}
export async function analysis(days: number) {
  const start =
    Math.floor((Date.now() + 19800000) / 86400000 - days + 1) * 86400000 -
    19800000;
  const queries = [
    "SELECT kind,COUNT(*) n,COUNT(DISTINCT session) sessions FROM events WHERE created>=? GROUP BY kind",
    "SELECT detail label,COUNT(*) n FROM events WHERE created>=? AND kind='search' GROUP BY detail ORDER BY n DESC LIMIT 10",
    "SELECT detail label,COUNT(*) n FROM events WHERE created>=? AND kind='product' GROUP BY detail ORDER BY n DESC LIMIT 10",
    "SELECT device label,COUNT(DISTINCT session) n FROM events WHERE created>=? AND kind='visit' GROUP BY device ORDER BY n DESC",
    "SELECT source label,COUNT(DISTINCT session) n FROM events WHERE created>=? AND kind='visit' GROUP BY source ORDER BY n DESC LIMIT 10",
    "SELECT strftime('%Y-%m-%d',created/1000+19800,'unixepoch') label,COUNT(DISTINCT session) n FROM events WHERE created>=? AND kind='visit' GROUP BY label",
  ];
  const [counts, searches, views, devices, sources, traffic] = (
    await db().batch(queries.map((sql) => db().prepare(sql).bind(start)))
  ).map((x) => x.results);
  return { start, counts, searches, views, devices, sources, traffic };
}
