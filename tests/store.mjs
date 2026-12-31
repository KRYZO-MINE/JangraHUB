import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import * as zod from "zod";
import ts from "typescript";
import { d, conn } from "./db.mjs";
import * as gateways from "../lib/gateways.ts";
import * as catalog from "../lib/catalog.ts";
import * as parts from "../lib/parts.ts";
import * as promo from "../lib/promo.ts";
import * as shipping from "../lib/delhivery.ts";
const owner = { uid: "staff", admin: true, email: "store@example.test" };
const customer = { uid: "user-a", email: "buyer@example.test", admin: false };
let user = owner;
const env = {
  PAYMENT_MODE: "live",
  CASHFREE_APP_ID: "fixture",
  CASHFREE_SECRET_KEY: "fixture",
  RAZORPAY_KEY_ID: "rzp_live_fixture",
  RAZORPAY_KEY_SECRET: "fixture",
  RAZORPAY_WEBHOOK_SECRET: "fixture",
};
const config = { ...catalog.defaults, live: true };
const db = {
  db: () => d,
  auth: async () => user,
  settings: async () => config,
  catalog: async () =>
    d.prepare("SELECT * FROM products WHERE active=1").all().results,
};
const modules = {
  zod,
  gateways,
  catalog,
  parts,
  promo,
  delhivery: shipping,
  db,
  runtime: { env },
};
function load(name) {
  const source = ts.transpileModule(readFileSync(name, "utf8"), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  }).outputText;
  const out = {};
  new Function("exports", "require", source)(out, (path) => {
    const key = path.split("/").at(-1);
    assert(Object.hasOwn(modules, key), key);
    return modules[key];
  });
  return out;
}
modules.social = load("lib/social.ts");
modules["payment-store"] = load("lib/payment-store.ts");
const route = load("app/api/shop/route.ts");
const { collection } = load("lib/collections.ts");
async function post(payload, status = 200) {
  const res = await route.POST(
    new Request("http://localhost/api/shop", {
      method: "POST",
      headers: { "x-jangrahub": "1", "content-type": "application/json" },
      body: JSON.stringify(payload),
    }),
  );
  const data = await res.json();
  assert.equal(
    res.status,
    status,
    JSON.stringify({ action: payload.action, data }),
  );
  return data;
}
const p = {
  category: "pc-components",
  part: "gpu",
  condition: "pre-owned",
  brand: "ASUS",
  name: "RTX 3060",
  attributes: JSON.stringify({ Chipset: "NVIDIA", VRAM: "12 GB" }),
  warranty: 3,
  image: "/images/gpu.webp",
  price: 19999,
  mrp: 24000,
  description: "Test product",
  specs: "12 GB | GDDR6",
  stock: 6,
  active: 1,
  revision: 1,
};
for (const t of parts.parts) {
  for (const brand of t.brands) {
    const m = parts.logos({
      ...p,
      category: t.dept,
      part: t.id,
      brand,
      attributes: "{}",
    });
    assert.ok(m.length, brand);
    m.forEach((x) => assert.ok(existsSync("public" + x.path), x.path));
  }
}
for (const [Chipset, brands] of Object.entries(parts.partners)) {
  for (const brand of brands.split("|")) {
    const m = parts.logos({
      ...p,
      brand,
      attributes: JSON.stringify({ Chipset }),
    });
    assert.equal(m.length, brand === Chipset ? 1 : 2);
    m.forEach((x) => assert.ok(existsSync("public" + x.path), x.path));
  }
}
await post({ action: "save", product: { ...p, warranty: 12 } }, 400);
await post({ action: "save", product: { ...p, condition: "new" } }, 400);
await post({ action: "save", product: p });
const product = d.prepare("SELECT * FROM products").first();
const id = product.id;
assert.ok(collection("pre-owned-gpu").matches(product));
assert.ok(!collection("new-gpu").matches(product));
const cpu = {
  ...p,
  part: "cpu",
  brand: "Intel",
  name: "Core i5-10400F",
  image: "/images/cpu.webp",
  attributes: JSON.stringify({
    Generation: "10",
    Family: "Core i5",
    Suffix: "F",
  }),
};
await post({ action: "save", product: cpu });
await post({ action: "save", product: { ...cpu, attributes: "{}" } }, 400);
assert.ok(!collection("pre-owned-gpu").matches(cpu));
await post({ action: "save", product: { ...product, warranty: 2 } });
await post({ action: "save", product }, 409);
assert.equal(
  d
    .prepare("SELECT warranty FROM products WHERE id=?")
    .bind(id)
    .first("warranty"),
  2,
);
console.log(
  "PASS all catalog logo paths, condition filters, CPU and GPU rules, edit revision",
);
const logo = {
  action: "brandLogo",
  brand: "ASUS",
  image: "/media/abcf-1234.webp",
};
await post(logo);
assert.equal(
  d.prepare("SELECT image FROM brand_logos WHERE brand='asus'").first("image"),
  logo.image,
);
assert.equal(
  parts.logos({ ...product, brandLogo: logo.image })[1].path,
  logo.image,
);
await post({ ...logo, image: "" });
user = customer;
await post(logo, 403);
await post({ action: "save", product: p }, 403);
const form = {
  action: "order",
  gateway: "cod",
  requestId: randomUUID(),
  customer: "QA buyer",
  phone: "9000000000",
  address: "Sample & Test address",
  city: "Hisar",
  state: "Haryana",
  pin: "125001",
  session: randomUUID(),
  items: [{ id, qty: 1, price: p.price }],
  coupon: "2027",
  total: 1,
  savings: 99999,
};
await post({ ...form, coupon: "fake" }, 409);
config.campaign = false;
await post(form, 409);
config.campaign = true;
const result = await post(form);
assert.equal((await post(form)).id, result.id);
const order = (id) =>
  d.prepare("SELECT * FROM orders WHERE id=?").bind(id).first();
const cod = order(result.id);
assert.equal(cod.total, 18399.08);
assert.equal(cod.savings, 1599.92);
assert.equal(cod.coupon, "2027");
assert.equal(JSON.parse(cod.lines)[0].warranty, "2 months");
assert.equal(promo.quote(999, "", false).total, 999);
assert.throws(() => promo.quote(999, "2027", false));
console.log(
  "PASS COD coupon, paise rounding, disabled/invalid code, server totals and order snapshots",
);
const review = {
  action: "review",
  product: id,
  author: "Shopper",
  rating: 3,
  body: "An offline fixture.",
};
await post(review, 409);
const feature = {
  action: "feature",
  consent: true,
  name: "Test profile",
  kind: "Creator",
  link: "https://example.test",
  orderId: cod.id,
};
await post(feature, 403);
user = owner;
await post(feature, 409);
await post({ action: "status", id: cod.id, status: "Confirmed" });
Object.assign(process.env, {
  DELHIVERY_TOKEN: "fixture",
  DELHIVERY_PICKUP_NAME: "Test pickup",
  DELHIVERY_MODE: "live",
  VERCEL_ENV: "production",
});
let bookings = 0;
const ship = {
  action: "ship",
  confirmed: true,
  mode: "live",
  id: cod.id,
  weight: 900,
  length: 30,
  width: 20,
  height: 10,
};
let payload;
globalThis.fetch = async (url, opts) => {
  bookings++;
  assert.equal(url, "https://track.delhivery.com/api/cmu/create.json");
  payload = JSON.parse(opts.body.get("data")).shipments[0];
  return Response.json({
    success: true,
    packages: [{ waybill: "12345678901", refnum: cod.id, status: "Success" }],
  });
};
user = customer;
await post(ship, 403);
user = owner;
await post(ship);
assert.equal(payload.cod_amount, 18399.08);
assert.equal(payload.payment_mode, "COD");
assert.equal(payload.add, form.address);
assert.equal(order(cod.id).tracking, "12345678901");
await post(ship, 409);
assert.equal(bookings, 1);
await post({ action: "status", id: cod.id, status: "Delivered" });
await post({ ...feature, consent: false }, 400);
await post(feature);
const member = (await modules.social.members())[0];
assert.equal(member.orderId, undefined);
await post({ action: "unfeature", id: member.id });
assert.equal((await modules.social.members()).length, 0);
user = owner;
await post(review, 409);
user = customer;
await post(review);
await post(review, 409);
assert.equal((await modules.social.reviews(id)).length, 0);
const [r] = await modules.social.reviews();
const moderate = { action: "moderate", id: r.id, state: "published" };
await post(moderate, 403);
user = owner;
await post(moderate);
assert.equal((await modules.social.reviews(id))[0].rating, 3);
await post({ ...moderate, state: "hidden" });
assert.equal((await modules.social.reviews(id)).length, 0);
console.log(
  "PASS Delhivery mock, duplicate shipment prevention, delivered purchases, consent and moderation",
);
for (const gateway of ["cashfree", "razorpay"]) {
  user = customer;
  globalThis.fetch = async (url, opts) => {
    assert.match(url, /^https:\/\/api\.(cashfree|razorpay)\.com\//);
    if (opts.method === "POST") {
      const a = JSON.parse(opts.body);
      if (gateway === "cashfree") {
        assert.equal(a.order_amount, 18399.08);
        return Response.json({ ...a, payment_session_id: "fixture" });
      }
      assert.equal(a.amount, 1839908);
      return Response.json({ ...a, id: "order_qa" });
    }
    const key = url.split("/orders/")[1].split("/")[0];
    if (gateway === "cashfree")
      return Response.json(
        url.endsWith("/payments")
          ? [
              {
                order_id: key,
                cf_payment_id: "mock",
                payment_amount: 18399.08,
                payment_currency: "INR",
                payment_status: "SUCCESS",
              },
            ]
          : {
              order_id: key,
              order_currency: "INR",
              order_amount: 18399.08,
              order_status: "PAID",
            },
      );
    return Response.json({
      items: [
        {
          order_id: key,
          id: "pay_qa",
          captured: true,
          status: "captured",
          amount: 1839908,
          currency: "INR",
        },
      ],
    });
  };
  const online = await post({ ...form, requestId: randomUUID(), gateway });
  assert.equal(online.amount, 18399.08);
  assert.equal(
    (await post({ action: "verify", id: online.id })).state,
    "Placed",
  );
  assert.equal(order(online.id).savings, 1599.92);
  assert.equal(order(online.id).coupon, "2027");
  if (gateway === "cashfree") {
    user = owner;
    await post({ action: "status", id: online.id, status: "Confirmed" });
    globalThis.fetch = async (_, opts) => {
      payload = JSON.parse(opts.body.get("data")).shipments[0];
      throw Error("Timeout");
    };
    await post({ ...ship, id: online.id }, 502);
    assert.equal(payload.payment_mode, "Prepaid");
    assert.equal(payload.cod_amount, 0);
    await post({ ...ship, id: online.id }, 409);
    assert.ok(order(online.id).shippingLock);
    await post({ action: "status", status: "Cancelled", id: online.id }, 403);
    d.prepare("UPDATE orders SET shippingLock=1 WHERE id=?")
      .bind(online.id)
      .run();
    await post({
      action: "reconcile",
      id: online.id,
      checked: true,
      awb: "11111111111",
    });
    assert.equal(order(online.id).status, "Shipped");
  }
  console.log(
    "PASS " +
      gateway +
      " mock checkout with 8% coupon and persisted final payment",
  );
}
conn.close();
