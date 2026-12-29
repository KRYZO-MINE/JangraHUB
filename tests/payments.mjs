import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import ts from "typescript";
import * as gateways from "../lib/gateways.ts";

// Exercise the actual payment module with an isolated SQLite database and offline provider responses.
const conn = new DatabaseSync(":memory:");
for (const m of readdirSync("drizzle")
  .filter((s) => s.endsWith(".sql"))
  .sort())
  conn.exec(readFileSync("drizzle/" + m, "utf8"));
class Query {
  constructor(sql) {
    this.sql = sql;
    this.args = [];
  }
  bind(...args) {
    this.args = args;
    return this;
  }
  first(key) {
    const row = conn.prepare(this.sql).get(...this.args);
    return key ? row?.[key] : row;
  }
  all() {
    return { results: conn.prepare(this.sql).all(...this.args) };
  }
  run() {
    return { meta: conn.prepare(this.sql).run(...this.args) };
  }
}
const d = {
  prepare: (sql) => new Query(sql),
  batch: (arr) => {
    conn.exec("BEGIN IMMEDIATE");
    try {
      const rows = arr.map((q) => q.run());
      conn.exec("COMMIT");
      return rows;
    } catch (e) {
      conn.exec("ROLLBACK");
      throw e;
    }
  },
};
const env = {
  PAYMENT_MODE: "test",
  RAZORPAY_KEY_ID: "rzp_test_mock",
  RAZORPAY_KEY_SECRET: randomUUID(),
  RAZORPAY_WEBHOOK_SECRET: randomUUID(),
  CASHFREE_APP_ID: "mock",
  CASHFREE_SECRET_KEY: randomUUID(),
};
const code = ts.transpileModule(readFileSync("lib/payment-store.ts", "utf8"), {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
  },
}).outputText;
const service = {};
new Function("exports", "require", code)(service, (name) => {
  if (name === "./db") return { db: () => d };
  if (name === "./gateways") return gateways;
  if (name === "cloudflare:workers" || name === "./runtime") return { env };
  throw Error("Unexpected dependency " + name);
});
const { methods, checkWebhook, checkRazorpay } = gateways;
assert.equal(methods({}, false, true).cashfree, false);
assert.equal(methods(env, true, true).razorpay, false);
assert.equal(methods(env, false, false).cashfree, false);
assert.equal(methods(env, false, true).razorpay, true);
assert.equal(
  methods({ ...env, PAYMENT_MODE: "live" }, true, false).razorpay,
  false,
);
function mac(key, text, enc = "hex") {
  return createHmac("sha256", key).update(text).digest(enc);
}
const payload = '{"amount":230.00}';
for (const g of ["razorpay", "cashfree"]) {
  const h = new Headers(
    g === "razorpay"
      ? { "x-razorpay-signature": mac(env.RAZORPAY_WEBHOOK_SECRET, payload) }
      : {
          "x-webhook-timestamp": "123",
          "x-webhook-signature": mac(
            env.CASHFREE_SECRET_KEY,
            "123" + payload,
            "base64",
          ),
        },
  );
  assert.ok(checkWebhook(env, g, h, payload));
  assert.ok(!checkWebhook(env, g, h, payload + " "));
}
console.log("PASS configuration and signed raw webhook checks");
conn.exec(
  "INSERT INTO products (id,name,brand,category,image,description,specs,price,mrp,stock) VALUES('abc','Controller','Sample','gaming-gear','/x','Trial','Black',230,300,4)",
);
function draft(gateway, id) {
  const fields = {
    email: "test@example.test",
    customer: "QA",
    phone: "9000000000",
    address: "Test Street",
    city: "Hisar",
    state: "Haryana",
    pin: "125001",
    session: randomUUID(),
    lines: [{ id: "abc", price: 230, name: "Controller", qty: 1, image: "/x" }],
  };
  return {
    id,
    owner: "alice",
    requestId: randomUUID(),
    gateway,
    mode: "test",
    created: Date.now(),
    amount: 230,
    payload: JSON.stringify(fields),
    provider: null,
    token: null,
    state: "Pending",
  };
}
let scenario = "pending",
  calls = 0;
globalThis.fetch = async (url, opts) => {
  const cf = url.startsWith("https://sandbox.cashfree.com/pg/orders");
  if (!cf) assert.match(url, /^https:\/\/api\.razorpay\.com\/v1\/orders/);
  if (opts.method === "POST") {
    const x = JSON.parse(opts.body);
    calls++;
    if (cf) {
      assert.equal(x.order_amount, 230);
      assert.ok(opts.headers["x-idempotency-key"]);
      return Response.json({ ...x, payment_session_id: "session" });
    }
    assert.equal(x.amount, 23000);
    return Response.json({
      id: "order_" + x.receipt.replaceAll("-", ""),
      amount: x.amount,
      currency: x.currency,
    });
  }
  const id = url.split("/orders/")[1].split("/")[0];
  if (cf) {
    if (!url.endsWith("/payments"))
      return Response.json({
        order_id: id,
        order_currency: "INR",
        order_amount: 230,
        order_status: scenario === "pending" ? "ACTIVE" : "PAID",
      });
    return Response.json([
      {
        order_id: id,
        cf_payment_id: "cf" + id,
        payment_amount: scenario === "mismatch" ? 1 : 230,
        payment_currency: "INR",
        payment_status: "SUCCESS",
      },
    ]);
  }
  return Response.json({
    items: [
      {
        order_id: id,
        id: "pay_" + id.slice(6),
        captured: scenario !== "pending",
        status: scenario === "pending" ? "authorized" : "captured",
        amount: scenario === "mismatch" ? 1 : 23000,
        currency: "INR",
      },
    ],
  });
};
const stock = () => d.prepare("SELECT stock FROM products").first("stock");
for (const [index, g] of ["cashfree", "razorpay"].entries()) {
  scenario = "pending";
  const a = draft(g, "JH-" + index);
  const before = stock(),
    start = calls;
  const x = await service.begin(a);
  assert.equal((await service.begin(a)).provider, x.provider);
  assert.equal(calls, start + 1);
  assert.equal((await service.pending("alice")).length, 1);
  assert.equal((await service.pending("bob")).length, 0);
  await assert.rejects(service.verify(a.id, "bob"));
  assert.equal((await service.verify(a.id, "alice")).paid, false);
  scenario = "mismatch";
  assert.equal((await service.verify(a.id, null)).paid, false);
  assert.equal(stock(), before);
  scenario = "captured";
  let proof;
  if (!index) {
    assert.equal(x.token, "session");
  } else {
    const pid = "pay_" + x.provider.slice(6);
    proof = {
      razorpay_order_id: x.provider,
      razorpay_payment_id: pid,
      razorpay_signature: mac(env.RAZORPAY_KEY_SECRET, x.provider + "|" + pid),
    };
    assert.equal(checkRazorpay(env, x.provider, proof), true);
    await assert.rejects(
      service.verify(a.id, "alice", {
        ...proof,
        razorpay_signature: "invalid",
      }),
    );
  }
  const results = await Promise.all([
    service.verify(a.id, "alice", proof),
    service.verify(a.id, null),
  ]);
  assert.ok(results.every((r) => r.state === "Placed"));
  assert.equal(stock(), before - 1);
  assert.equal((await service.verify(a.id, null)).paid, true);
  assert.equal((await service.pending("alice")).length, 0);
  assert.equal(
    d.prepare("SELECT count(*) n FROM orders WHERE id=?").bind(a.id).first("n"),
    1,
  );
  assert.equal(
    d
      .prepare("SELECT count(*) n FROM events WHERE detail=?")
      .bind(a.id)
      .first("n"),
    1,
  );
  console.log(
    "PASS " +
      g +
      " session, owner, amount, status, duplicate callbacks, order and stock",
  );
}
const late = draft("cashfree", "JH-3");
await service.begin(late);
conn.exec("UPDATE products SET stock=0");
assert.equal((await service.verify(late.id, null)).state, "Payment review");
assert.equal(stock(), 0);
console.log("PASS late capture with no stock");
conn.close();
