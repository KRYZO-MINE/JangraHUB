import { createHmac, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
export type Gateway = "cashfree" | "razorpay";
export type Secrets = {
  PAYMENT_MODE?: string;
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  RAZORPAY_WEBHOOK_SECRET?: string;
  CASHFREE_APP_ID?: string;
  CASHFREE_SECRET_KEY?: string;
};
export type Attempt = {
  id: string;
  owner: string;
  requestId: string;
  gateway: Gateway;
  mode: string;
  created: number;
  amount: number;
  payload: string;
  provider: string | null;
  token: string | null;
  state: string;
};
export function methods(env: Secrets, live: boolean, admin: boolean) {
  const mode = live ? "live" : "test";
  const active = (live || admin) && env.PAYMENT_MODE === mode;
  return {
    mode,
    razorpay: !!(
      active &&
      env.RAZORPAY_KEY_ID?.startsWith("rzp_" + mode + "_") &&
      env.RAZORPAY_KEY_SECRET &&
      env.RAZORPAY_WEBHOOK_SECRET
    ),
    cashfree: !!(active && env.CASHFREE_APP_ID && env.CASHFREE_SECRET_KEY),
  };
}
function validMac(
  key: string | undefined,
  raw: string,
  sig: string | null,
  encoding: "hex" | "base64",
) {
  if (!key || !sig) return false;
  const expected = createHmac("sha256", key).update(raw).digest(encoding);
  const a = Buffer.from(expected),
    b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function checkWebhook(
  env: Secrets,
  g: Gateway,
  h: Headers,
  body: string,
) {
  if (g === "razorpay")
    return validMac(
      env.RAZORPAY_WEBHOOK_SECRET,
      body,
      h.get("x-razorpay-signature"),
      "hex",
    );
  const timestamp = h.get("x-webhook-timestamp");
  return (
    !!timestamp &&
    validMac(
      env.CASHFREE_SECRET_KEY,
      timestamp + body,
      h.get("x-webhook-signature"),
      "base64",
    )
  );
}
export function checkRazorpay(env: Secrets, provider: string, fields: any) {
  return (
    fields?.razorpay_order_id === provider &&
    /^pay_[a-zA-Z0-9]+$/.test(fields.razorpay_payment_id) &&
    typeof fields.razorpay_signature === "string" &&
    validMac(
      env.RAZORPAY_KEY_SECRET,
      provider + "|" + fields.razorpay_payment_id,
      fields.razorpay_signature,
      "hex",
    )
  );
}
async function remote(env: Secrets, a: Attempt, path: string, body?: any) {
  if (!methods(env, a.mode === "live", true)[a.gateway])
    throw Error("Inactive gateway");
  const cf = a.gateway === "cashfree";
  const url = cf
    ? a.mode === "test"
      ? "https://sandbox.cashfree.com/pg"
      : "https://api.cashfree.com/pg"
    : "https://api.razorpay.com/v1";
  const headers: Record<string, string> = cf
    ? {
        "x-api-version": "2025-01-01",
        "x-client-id": env.CASHFREE_APP_ID!,
        "x-client-secret": env.CASHFREE_SECRET_KEY!,
      }
    : {
        Authorization:
          "Basic " +
          Buffer.from(
            env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET,
          ).toString("base64"),
      };
  if (body && cf) headers["x-idempotency-key"] = a.requestId;
  const res = await fetch(url + "/orders" + path, {
    method: body ? "POST" : "GET",
    headers: { ...headers, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw Error("Payment service unavailable");
  return (await res.json()) as any;
}
export async function createRemote(env: Secrets, a: Attempt) {
  if (a.gateway === "cashfree") {
    const data = JSON.parse(a.payload);
    const order = await remote(env, a, "", {
      order_id: a.id,
      order_amount: a.amount,
      order_currency: "INR",
      customer_details: {
        customer_id: a.id,
        customer_phone: data.phone,
        customer_email: data.email,
      },
    });
    if (
      order.order_id !== a.id ||
      !order.payment_session_id ||
      order.order_currency !== "INR" ||
      Number(order.order_amount) !== a.amount
    )
      throw Error("Cashfree order mismatch");
    return { provider: a.id, token: order.payment_session_id as string };
  }
  const order = await remote(env, a, "", {
    amount: Math.round(a.amount * 100),
    currency: "INR",
    receipt: a.id,
    notes: { store_order: a.id },
  });
  if (
    !/^order_[a-zA-Z0-9]+$/.test(order.id) ||
    order.amount !== Math.round(a.amount * 100) ||
    order.currency !== "INR"
  )
    throw Error("Razorpay order mismatch");
  return { provider: order.id as string, token: "" };
}
export async function confirmed(
  env: Secrets,
  a: Attempt,
  expected?: string,
): Promise<string | null> {
  if (!a.provider) return null;
  const path = "/" + encodeURIComponent(a.provider);
  if (a.gateway === "cashfree") {
    const o = await remote(env, a, path);
    if (
      o.order_id !== a.id ||
      o.order_status !== "PAID" ||
      o.order_currency !== "INR" ||
      Number(o.order_amount) !== a.amount
    )
      return null;
    const rows = await remote(env, a, path + "/payments");
    const paid = rows.find(
      (v: any) =>
        v.order_id === a.id &&
        v.payment_status === "SUCCESS" &&
        v.payment_currency === "INR" &&
        Number(v.payment_amount) === a.amount &&
        v.cf_payment_id,
    );
    return paid ? String(paid.cf_payment_id) : null;
  }
  const payments = await remote(env, a, path + "/payments");
  const p = payments.items.find(
    (v: any) =>
      v.order_id === a.provider &&
      v.status === "captured" &&
      v.captured === true &&
      v.currency === "INR" &&
      v.amount === Math.round(a.amount * 100) &&
      !v.amount_refunded &&
      v.id &&
      (!expected || v.id === expected),
  );
  return p?.id || null;
}
