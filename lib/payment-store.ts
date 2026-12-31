import { env } from "./runtime";
import { db } from "./db";
import {
  createRemote,
  confirmed,
  checkRazorpay,
  methods,
  type Attempt,
} from "./gateways";
import type { Item } from "./catalog";
export function paymentMethods(live: boolean, admin: boolean) {
  return methods(env, live, admin);
}
export async function pending(uid: string | null) {
  const q = db().prepare(
    "SELECT id,gateway,created,amount,mode FROM payment_sessions WHERE state='Pending' AND provider IS NOT NULL " +
      (uid ? "AND owner=? " : "") +
      "ORDER BY created DESC LIMIT 40",
  );
  return (await (uid ? q.bind(uid) : q).all()).results;
}
export async function begin(a: Attempt) {
  const d = db();
  await d
    .prepare(
      "INSERT OR IGNORE INTO payment_sessions(id,owner,requestId,gateway,mode,created,amount,payload) VALUES(?,?,?,?,?,?,?,?)",
    )
    .bind(
      a.id,
      a.owner,
      a.requestId,
      a.gateway,
      a.mode,
      a.created,
      a.amount,
      a.payload,
    )
    .run();
  const stored = await d
    .prepare("SELECT * FROM payment_sessions WHERE requestId=? AND owner=?")
    .bind(a.requestId, a.owner)
    .first<Attempt>();
  if (
    !stored ||
    stored.gateway !== a.gateway ||
    stored.amount !== a.amount ||
    stored.mode !== a.mode ||
    stored.payload !== a.payload
  )
    throw Error("Wrong session");
  if (stored.state !== "Pending")
    return { id: stored.id, paid: true, state: stored.state };
  if (!stored.provider) {
    const remote = await createRemote(env, stored);
    await d
      .prepare(
        "UPDATE payment_sessions SET provider=?, token=? WHERE id=? AND provider IS NULL",
      )
      .bind(remote.provider, remote.token, stored.id)
      .run();
  }
  const row = await d
    .prepare("SELECT * FROM payment_sessions WHERE id=?")
    .bind(stored.id)
    .first<Attempt>();
  if (!row?.provider) throw Error("Incomplete session");
  return {
    id: row.id,
    gateway: row.gateway,
    mode: row.mode,
    provider: row.provider,
    token: row.token,
    amount: row.amount,
    key: row.gateway === "razorpay" ? env.RAZORPAY_KEY_ID : undefined,
  };
}
export async function verify(id: string, uid: string | null, proof?: any) {
  const d = db();
  const a = await d
    .prepare("SELECT * FROM payment_sessions WHERE id=?")
    .bind(id)
    .first<Attempt>();
  if (!a || (uid !== null && uid !== a.owner) || !a.provider)
    throw Error("Invalid session");
  if (a.state !== "Pending") return { id, paid: true, state: a.state };
  if (
    proof &&
    (a.gateway !== "razorpay" || !checkRazorpay(env, a.provider, proof))
  )
    throw Error("Invalid signature");
  const payment = await confirmed(env, a, proof?.razorpay_payment_id);
  if (!payment) return { id, paid: false, state: "Pending" };
  const form = JSON.parse(a.payload),
    lines: Item[] = form.lines,
    now = Date.now();
  // The same write transaction serializes callbacks and webhooks. Check stock
  // before decrementing. A late capture without stock must stay visible for review.
  const available = lines
    .map(
      () =>
        "EXISTS(SELECT 1 FROM products WHERE id=? AND active=1 AND stock>=?)",
    )
    .join(" AND ");
  await d.batch([
    d
      .prepare(
        "INSERT INTO orders(id,owner,customer,email,phone,address,city,state,pin,lines,total,created,requestId,gateway,paymentRef,paymode,coupon,savings,status) SELECT id,owner,?,?,?,?,?,?,?,?,amount,?,requestId,gateway,?,mode,?,?,CASE WHEN " +
          available +
          " THEN 'Placed' ELSE 'Payment review' END FROM payment_sessions WHERE id=? AND state='Pending'",
      )
      .bind(
        form.customer,
        form.email,
        form.phone,
        form.address,
        form.city,
        form.state,
        form.pin,
        JSON.stringify(lines),
        now,
        payment,
        form.coupon || "",
        form.savings || 0,
        ...lines.flatMap((x) => [x.id, x.qty]),
        id,
      ),
    ...lines.map((x) =>
      d
        .prepare(
          "UPDATE products SET stock=stock-?,revision=revision+1 WHERE id=? AND EXISTS (SELECT 1 FROM payment_sessions p JOIN orders o ON o.id=p.id WHERE p.id=? AND p.state='Pending' AND o.status='Placed')",
        )
        .bind(x.qty, x.id, id),
    ),
    d
      .prepare(
        "INSERT INTO events SELECT ?,?,'purchase',id,'','' FROM payment_sessions WHERE id=? AND state='Pending'",
      )
      .bind(now, form.session, id),
    d
      .prepare(
        "UPDATE payment_sessions SET state=(SELECT status FROM orders WHERE id=?),token=NULL,payload='{}' WHERE id=? AND state='Pending'",
      )
      .bind(id, id),
  ]);
  return {
    id,
    paid: true,
    state: await d
      .prepare("SELECT status FROM orders WHERE id=?")
      .bind(id)
      .first<string>("status"),
  };
}
