"use client";
import {
  useState,
  useEffect,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";
import { Check, PackageCheck, Wallet, TriangleAlert } from "lucide-react";
import {
  type User,
  type Settings,
  type Product,
  type Order,
  money,
  dateLabel,
  statuses,
} from "../lib/catalog";
import {
  type Options,
  type Method,
  names,
  PaymentChoice,
  launchPayment,
  PaymentBadge,
  PendingPayments,
} from "./payment-ui";
import { session, api } from "./api-client";
import { Policy, Coupon } from "./ShopExtras";
function Login({ to }: { to: string }) {
  return (
    <div className="empty">
      <h2>
        Sign in to{" "}
        {to === "orders" ? "see your orders" : "continue to checkout"}
      </h2>
      <p>Use your Google account to keep track of your orders.</p>
      <a
        href={"/api/auth/signin?callbackUrl=%2F" + to}
        className="btn"
        target="_top"
      >
        Sign in with Google
      </a>
    </div>
  );
}
type CheckoutProps = {
  coupon: string;
  savings: number;
  setCode: (s: string) => void;
  payable: number;
  lines: Product[];
  cart: Record<string, number>;
  ready: boolean;
  problem: boolean;
  config: Settings;
  bag: ReactNode;
  summary: ReactNode;
  user: User | null;
  clear: () => void;
};
export function Checkout({
  coupon,
  savings,
  setCode,
  payable,
  lines,
  cart,
  user,
  summary,
  bag,
  ready,
  config,
  problem,
  clear,
}: CheckoutProps) {
  const [error, fail] = useState(""),
    [code, done] = useState(""),
    [busy, wait] = useState(false);
  const requestId = useRef(""),
    fingerprint = useRef("");
  const [gateway, choose] = useState<Method>("cod"),
    [options, configure] = useState<Options | null>(null),
    [review, onReview] = useState(false),
    [attempt, started] = useState("");
  useEffect(() => {
    if (user)
      api(null, "?view=payments")
        .then(configure)
        .catch(() => {});
  }, []);
  async function place(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    wait(true);
    fail("");
    try {
      const fp = JSON.stringify([
        gateway,
        coupon,
        cart,
        Object.fromEntries(form),
      ]);
      if (fp !== fingerprint.current) {
        requestId.current = crypto.randomUUID();
        fingerprint.current = fp;
      }
      const order = await api({
        gateway,
        ...Object.fromEntries(form),
        session: session(),
        requestId: requestId.current,
        action: "order",
        coupon,
        items: lines.map((p) => ({
          id: p.id,
          qty: cart[p.id],
          price: p.price,
        })),
      });
      if (gateway !== "cod") {
        started(order.id);
        const result = await launchPayment(order, form, user!.email);
        if (!result.paid) {
          fail(
            "Payment not confirmed. If debited, check My orders before retrying.",
          );
          return;
        }
        onReview(result.state === "Payment review");
      }
      done(order.id);
      clear();
      window.scrollTo(0, 0);
    } catch (err: any) {
      fail(err.message);
    } finally {
      wait(false);
    }
  }
  if (code)
    return (
      <div className="empty">
        <PackageCheck size={54} />
        <h1>{config.live ? "Order placed" : "Test order placed"}</h1>
        <p>
          Order {code} · {names[gateway]}
          {gateway !== "cod" ? " · Paid" : ""}
        </p>
        {review && (
          <p>
            Stock changed during payment. Contact support for fulfilment or a
            refund.
          </p>
        )}
        <a href="/orders" className="btn">
          Track order
        </a>
      </div>
    );
  if (!ready) return <p>Loading cart…</p>;
  if (!lines.length)
    return (
      <div className="empty">
        <h2>Your cart is empty</h2>
        <a href="/shop" className="btn">
          Explore products
        </a>
      </div>
    );
  if (!user) return <Login to="checkout" />;
  if (!config.live && !user.admin)
    return (
      <div className="empty">The store is in preview. Orders are paused.</div>
    );
  return (
    <section className="subpage">
      <h1>Checkout</h1>
      <form className="checkout" onSubmit={place}>
        <div className="panel">
          <h2>Delivery details</h2>
          <p>{user.email}</p>
          <div className="formgrid">
            <label>
              Full name
              <input
                required
                name="customer"
                autoComplete="name"
                minLength={2}
                maxLength={75}
                defaultValue={user.name.includes("@") ? "" : user.name}
              />
            </label>
            <label>
              Mobile number
              <input
                required
                name="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                pattern="[6-9][0-9]{9}"
                placeholder="10-digit Indian number"
                maxLength={10}
              />
            </label>
            <label className="span">
              Street address
              <textarea
                required
                minLength={8}
                maxLength={240}
                name="address"
                autoComplete="street-address"
                placeholder="House or flat number, street and locality"
              />
            </label>
            <label>
              City
              <input
                required
                minLength={2}
                maxLength={70}
                name="city"
                autoComplete="address-level2"
              />
            </label>
            <label>
              State / Union territory
              <input
                required
                minLength={2}
                maxLength={70}
                name="state"
                autoComplete="address-level1"
              />
            </label>
            <label>
              PIN code
              <input
                required
                name="pin"
                autoComplete="postal-code"
                inputMode="numeric"
                pattern="[1-9][0-9]{5}"
                maxLength={6}
                placeholder="6 digits"
              />
            </label>
            <label>
              Country
              <input readOnly value="India" />
            </label>
          </div>
          {config.campaign && (
            <Coupon code={coupon} savings={savings} set={setCode} busy={busy} />
          )}
          <PaymentChoice
            selected={gateway}
            select={choose}
            options={options}
            busy={busy}
          />
          <p>{config.shipping}</p>
          <p>
            Delhivery · Report returns within 48 hours. Standard replacement
            only after that through day 5. Statutory rights apply.
          </p>
          <a className="link" href="/help" target="_blank">
            Shipping & returns
          </a>
        </div>
        <div className="panel">
          <h2>Order summary</h2>
          {bag}
          {summary}
          {!config.live && (
            <p className="alert">
              <TriangleAlert size={19} />
              Preview mode. Test orders update inventory and analytics. Cancel
              after testing to restore stock.
            </p>
          )}
          {attempt && (
            <p>
              Payment reference · {attempt}{" "}
              <a className="link" href="/orders">
                Check My orders
              </a>
            </p>
          )}
          <p className="error" role="alert">
            {error}
          </p>
          <button disabled={problem || busy} className="btn wide">
            {busy
              ? "Saving…"
              : gateway !== "cod"
                ? "Pay with " + names[gateway]
                : config.live
                  ? "Place order"
                  : "Place test order"}
            {!busy && " · " + money(payable)}
          </button>
        </div>
      </form>
    </section>
  );
}
export function Orders({ user }: { user: User | null }) {
  const [attempts, record] = useState<any[]>([]);
  const [orders, set] = useState<Order[] | null>(null),
    [error, fail] = useState(""),
    [cancel, ask] = useState(""),
    [busy, wait] = useState(false);
  function load() {
    return api(null, "?view=orders")
      .then((r) => {
        set(r.orders);
        record(r.pending);
      })
      .catch((err) => fail(err.message));
  }
  useEffect(() => {
    if (user) load();
  }, []);
  async function stop(id: string) {
    try {
      wait(true);
      await api({ action: "status", status: "Cancelled", id });
      ask("");
      await load();
    } catch (err: any) {
      fail(err.message);
    } finally {
      wait(false);
    }
  }
  if (!user) return <Login to="orders" />;
  return (
    <section className="subpage narrow">
      <h1>My orders</h1>
      <PendingPayments entries={attempts} reload={load} />
      <p className="error">{error}</p>
      {!orders && !error && <p>Loading orders…</p>}
      {orders?.length === 0 && (
        <div className="empty">
          <h2>No orders yet</h2>
          <a href="/shop" className="btn">
            Start shopping
          </a>
        </div>
      )}
      {orders?.map((o) => (
        <div key={o.id} className="panel order">
          <div className="row">
            <b>{o.id}</b>
            <span className="badge">{o.status}</span>
          </div>
          <p>
            {dateLabel(o.created)} · {money(o.total)}
          </p>
          <PaymentBadge order={o} />
          {o.coupon && (
            <p className="good">
              Coupon {o.coupon} · saved {money(o.savings)}
            </p>
          )}
          {o.status !== "Payment review" && o.status !== "Cancelled" && (
            <div className="steps">
              {statuses.slice(0, 4).map((s, i) => (
                <span
                  className={i <= statuses.indexOf(o.status) ? "done" : ""}
                  key={s}
                >
                  {s}
                </span>
              ))}
            </div>
          )}
          {o.lines.map((x) => (
            <div className="order-item" key={x.id}>
              <img alt="" src={x.image} />
              <span>
                {x.name} × {x.qty}
                <small className="jh-line">
                  {x.condition} {x.warranty && " · " + x.warranty + " warranty"}
                </small>
                {o.status === "Delivered" && (
                  <a href={"/product/" + x.id + "#reviews"} className="link">
                    Write a review →
                  </a>
                )}
              </span>
              <b>{money(x.price * x.qty)}</b>
            </div>
          ))}
          <p>
            {o.address}, {o.city}, {o.state} {o.pin}
          </p>
          {o.tracking &&
            (/^[0-9]{6,24}$/.test(o.tracking) ? (
              <a
                className="link"
                target="_blank"
                rel="noopener noreferrer"
                href={"https://www.delhivery.com/track/package/" + o.tracking}
              >
                Track on Delhivery · {o.tracking} ↗
              </a>
            ) : (
              <p>Shipment reference · {o.tracking}</p>
            ))}
          {!o.shippingLock &&
            ["Placed", "Confirmed"].includes(o.status) &&
            (cancel === o.id ? (
              <div className="inline">
                <button
                  disabled={busy}
                  className="btn"
                  onClick={() => stop(o.id)}
                >
                  Confirm cancellation
                </button>
                <button onClick={() => ask("")}>Keep order</button>
              </div>
            ) : (
              <button className="link" onClick={() => ask(o.id)}>
                Cancel order
              </button>
            ))}
        </div>
      ))}
    </section>
  );
}
export function Help({
  config,
  privacy,
}: {
  config: Settings;
  privacy: boolean;
}) {
  return (
    <article className="subpage narrow">
      <h1>{privacy ? "Privacy" : "Shipping & returns"}</h1>
      {privacy ? (
        <>
          <h2>Orders and accounts</h2>
          <p>
            We use your signed-in account, contact details, address and order
            contents to process purchases, track delivery and handle support.
            The store administrator can access order details. If you select
            online payment, the chosen gateway (Cashfree or Razorpay) receives
            your transaction and contact details for processing. JangraHub
            stores the payment reference, not card credentials or UPI PINs. Cash
            on delivery is also available.
          </p>
          <p>
            Delivery details and parcel information are shared with Delhivery to
            ship your order. We display your chosen review name, rating and
            feedback after moderation. Contact support to remove a review or a
            community profile.
          </p>
          <h2>Shopping activity</h2>
          <p>
            This browser stores your cart and wishlist. Clearing site data
            removes them. We use a session identifier, device type, referring
            domain, pages viewed, searches and shopping actions to understand
            store activity. Avoid entering personal information into product
            search.
          </p>
        </>
      ) : (
        <>
          <h2>Delivery in India</h2>
          <p>
            Delhivery tracking appears under My orders once an AWB is assigned.
          </p>
          <p>{config.shipping}</p>
          <h2>Order changes</h2>
          <p>
            Visit{" "}
            <a className="link" href="/orders">
              My orders
            </a>{" "}
            to track your order or cancel before it ships. For a prepaid refund
            request, contact support with your order number.
          </p>
          <h2>Returns & replacements</h2>
          <Policy />
          <h2>GPU warranty</h2>
          <p>
            Pre-owned graphics cards carry 2–3 months of warranty and new
            graphics cards carry 1–3 years. Check your product listing for the
            exact term.
          </p>
          <p>{config.returns}</p>
        </>
      )}
      <h2>Contact</h2>
      {config.support ? (
        <a className="link" href={"mailto:" + config.support}>
          {config.support}
        </a>
      ) : (
        <p>Support opens when the store launches.</p>
      )}
    </article>
  );
}
