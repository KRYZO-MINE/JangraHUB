"use client";
import { useState } from "react";
import { Wallet, Banknote, CreditCard, ShieldCheck } from "lucide-react";
import { api } from "./api-client";
import { money, dateLabel, type Order } from "../lib/catalog";
export const names = {
  cod: "Cash on delivery",
  cashfree: "Cashfree",
  razorpay: "Razorpay",
};
export type Method = keyof typeof names;
export type Options = { mode: string; cashfree: boolean; razorpay: boolean };
export function PaymentChoice({
  selected,
  select,
  options,
  busy,
}: {
  selected: Method;
  select: (m: Method) => void;
  options: Options | null;
  busy: boolean;
}) {
  return (
    <fieldset className="pay-options" disabled={busy}>
      <legend>
        <Wallet size={20} />
        Payment method
      </legend>
      {(["cod", "razorpay", "cashfree"] as Method[]).map((g) => {
        const on = g === "cod" || options?.[g];
        const Icon = g === "cod" ? Banknote : CreditCard;
        return (
          <label className={selected === g ? "chosen" : ""} key={g}>
            <input
              type="radio"
              name="gateway"
              value={g}
              disabled={!on}
              checked={selected === g}
              onChange={() => select(g)}
            />
            <span>
              <b>{names[g]}</b>
              {g !== "cod" && (
                <em>
                  {!on
                    ? "Unavailable"
                    : options?.mode === "test"
                      ? "Test mode"
                      : "Online"}
                </em>
              )}
              <small>
                {g === "cod"
                  ? "Pay when your order arrives"
                  : "UPI · Credit & debit cards · Net banking"}
              </small>
            </span>
            <Icon size={22} />
          </label>
        );
      })}
      {selected !== "cod" && (
        <p className="inline">
          <ShieldCheck size={18} />
          Choose an available payment method in {names[selected]} checkout.{" "}
          {options?.mode === "test" ? "Use test details only." : ""}
        </p>
      )}
    </fieldset>
  );
}
function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.async = true;
    script.src = src;
    const timeout = setTimeout(
      () => reject(Error("Payment checkout timed out.")),
      18000,
    );
    script.onload = () => {
      clearTimeout(timeout);
      resolve();
    };
    script.onerror = () => {
      clearTimeout(timeout);
      reject(Error("Could not open payment checkout."));
    };
    document.head.appendChild(script);
  });
}
export async function launchPayment(order: any, form: FormData, email: string) {
  if (order.paid) return order;
  const w = window as any;
  let proof: any;
  if (order.gateway === "razorpay") {
    if (!w.Razorpay)
      await loadScript("https://checkout.razorpay.com/v1/checkout.js");
    proof = await new Promise((resolve) => {
      const rz = new w.Razorpay({
        key: order.key,
        amount: Math.round(order.amount * 100),
        currency: "INR",
        name: "JangraHub",
        description: "Order " + order.id,
        order_id: order.provider,
        prefill: {
          name: form.get("customer"),
          email,
          contact: "+91" + form.get("phone"),
        },
        theme: { color: "#6b32ef" },
        handler: resolve,
        modal: { ondismiss: () => resolve(undefined) },
      });
      rz.open();
    });
  } else if (order.gateway === "cashfree") {
    if (!w.Cashfree)
      await loadScript("https://sdk.cashfree.com/js/v3/cashfree.js");
    const cf = w.Cashfree({
      mode: order.mode === "test" ? "sandbox" : "production",
    });
    await cf.checkout({
      paymentSessionId: order.token,
      redirectTarget: "_modal",
    });
  } else throw Error("Invalid payment method.");
  return api({ action: "verify", id: order.id, proof });
}
export function PaymentBadge({ order: o }: { order: Order }) {
  return (
    <>
      <span className="badge">
        {names[o.gateway as Method]}
        {o.gateway !== "cod"
          ? " · Paid" + (o.paymode === "test" ? " (test)" : "")
          : o.paymode === "test"
            ? " (test)"
            : ""}
      </span>
      {o.status === "Payment review" && (
        <p className="alert">
          Payment received after stock changed. Contact support for fulfilment
          or a refund.
        </p>
      )}
      {o.gateway !== "cod" && o.status === "Cancelled" && (
        <p className="alert">
          Online refunds are handled separately. Check the gateway for refund
          status.
        </p>
      )}
    </>
  );
}
export function PendingPayments({
  entries,
  reload,
}: {
  entries: any[];
  reload: () => unknown;
}) {
  const [msg, set] = useState(""),
    [busy, wait] = useState(false);
  async function check(id: string) {
    wait(true);
    set("");
    try {
      const r = await api({ action: "verify", id });
      if (r.paid) {
        set("Payment confirmed.");
        await reload();
      } else
        set(
          "Payment is not confirmed. If debited, contact support with " +
            id +
            " before paying again.",
        );
    } catch {
      set("Unable to confirm payment. Try checking again later.");
    } finally {
      wait(false);
    }
  }
  if (!entries?.length) return null;
  return (
    <details className="pending">
      <summary>Unconfirmed payments ({entries.length})</summary>
      <p>
        These attempts have not created orders yet. Check payment status here if
        checkout closed.
      </p>
      {entries.map((x) => (
        <div className="row" key={x.id}>
          <span>
            {x.id} · {names[x.gateway as Method]} · {money(x.amount)} ·{" "}
            {dateLabel(x.created)}
          </span>
          <button disabled={busy} className="link" onClick={() => check(x.id)}>
            Check status
          </button>
        </div>
      ))}
      {msg && <p role="status">{msg}</p>}
    </details>
  );
}
