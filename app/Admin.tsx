"use client";
import { useState, useEffect, type FormEvent } from "react";
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  Boxes,
  ShoppingBag,
  Settings2,
  Users,
  Store,
  RefreshCw,
  Plus,
  Check,
  Pencil,
  Download,
  ShieldCheck,
  TriangleAlert,
  IndianRupee,
  PackageCheck,
  MousePointerClick,
  Eye,
  X,
  LockKeyhole,
} from "lucide-react";
import {
  type Product,
  type Order,
  type Settings,
  type User,
  category,
  categories,
  money,
  match,
  dateLabel,
  statuses,
} from "../lib/catalog";
import { api } from "./api-client";
import { PendingPayments, PaymentBadge } from "./payment-ui";
import { Brand } from "./brand";
import "./admin.css";
import InventoryFields from "./InventoryFields";
import { CommunityAdmin, Dispatch, BrandLibrary } from "./Operations";
import { conditionName, partOf, warrantyLabel } from "../lib/parts";
import type { Review, Member } from "../lib/social";
type Row = { label: string; n: number };
type Report = {
  brandLogos: { brand: string; image: string }[];
  reviews: Review[];
  members: Member[];
  courier: string;
  pending: any[];
  methods: { mode: string; razorpay: boolean; cashfree: boolean };
  orders: Order[];
  products: Product[];
  config: Settings;
  stats: {
    start: number;
    counts: { kind: string; n: number; sessions: number }[];
    searches: Row[];
    devices: Row[];
    sources: Row[];
    traffic: Row[];
    views: Row[];
  };
};
const tabs = [
  "Overview",
  "Analytics",
  "Orders",
  "Inventory",
  "Customers",
  "Settings",
  "Community",
];
const icons = [
  LayoutDashboard,
  ChartNoAxesCombined,
  ShoppingBag,
  Boxes,
  Users,
  Settings2,
  ShieldCheck,
];
const blank: Product = {
  name: "",
  category: categories[0].id,
  id: "",
  image: "",
  brand: "",
  description: "",
  specs: "",
  price: 0,
  mrp: 0,
  stock: 1,
  active: 1,
  revision: 1,
};
function sum(list: Order[]) {
  return list.reduce((a, o) => a + o.total, 0);
}
function ranking(list: string[], values: number[] = []) {
  const map = new Map<string, number>();
  list.forEach((s, i) => map.set(s, (map.get(s) || 0) + (values[i] ?? 1)));
  return Array.from(map, ([label, n]) => ({ label, n }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 10);
}
function Bars({
  name,
  rows,
  price = false,
}: {
  name: string;
  rows: Row[];
  price?: boolean;
}) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div className="panel bars">
      <h3>{name}</h3>
      {rows.length ? (
        rows.map((r) => (
          <div key={r.label} className="baritem">
            <div className="row">
              <span>{r.label}</span>
              <b>{price ? money(r.n) : r.n}</b>
            </div>
            <div>
              <i style={{ width: (100 * r.n) / max + "%" }} />
            </div>
          </div>
        ))
      ) : (
        <p>No activity in this period.</p>
      )}
    </div>
  );
}
function csv(name: string, data: (string | number)[][]) {
  const cell = (v: string | number) => {
    const val = String(v);
    return (
      '"' +
      (/^[\s]*[=+@-]/.test(val) ? "'" : "") +
      val.replaceAll('"', '""') +
      '"'
    );
  };
  const b = new Blob(
    ["\ufeff" + data.map((r) => r.map(cell).join(",")).join("\r\n")],
    { type: "text/csv;charset=utf-8;" },
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(b);
  a.download = "JangraHub-" + name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
function Chart({ data, days }: { data: Report; days: number }) {
  const [metric, select] = useState("Sales"),
    [index, hover] = useState<number | null>(null);
  const list = Array.from({ length: days }, (_, i) => {
    const time = data.stats.start + 86400000 * i;
    const orders = data.orders.filter(
      (o) =>
        o.created >= time &&
        o.created < time + 86400000 &&
        o.status !== "Cancelled" &&
        o.status !== "Payment review",
    );
    const visits =
      data.stats.traffic.find(
        (r) => r.label === new Date(time + 19800000).toISOString().slice(0, 10),
      )?.n || 0;
    return {
      x: dateLabel(time),
      n:
        metric === "Sales"
          ? sum(orders)
          : metric === "Orders"
            ? orders.length
            : visits,
    };
  });
  const max = Math.max(...list.map((p) => p.n), 1),
    active = list[index ?? days - 1] || list[days - 1];
  const amount = (v: number) => (metric === "Sales" ? money(v) : v);
  return (
    <div className="panel chart">
      <div className="row">
        <h3>Daily performance</h3>
        <select
          value={metric}
          aria-label="Chart metric"
          onChange={(e) => select(e.target.value)}
        >
          <option>Sales</option>
          <option>Orders</option>
          <option>Sessions</option>
        </select>
      </div>
      <p>
        {active.x} · <b>{amount(active.n)}</b>
      </p>
      <div className="chart-body" onMouseLeave={() => hover(null)}>
        {list.map(({ n, x }, i) => (
          <button
            aria-label={x + " " + amount(n)}
            key={x}
            onFocus={() => hover(i)}
            onClick={() => hover(i)}
            onMouseEnter={() => hover(i)}
          >
            <i
              style={{
                height: Math.max(n ? 4 : 1, (100 * n) / max) + "%",
                opacity: index === i ? 1 : n ? 0.78 : 0.2,
              }}
            />
          </button>
        ))}
        {list.every((p) => !p.n) && (
          <span>No {metric.toLowerCase()} in this period</span>
        )}
      </div>
      <div className="row muted">
        <span>{list[0].x}</span>
        <span>{list[days - 1].x}</span>
      </div>
    </div>
  );
}
export default function Admin({ user }: { user: User | null }) {
  const [view, tab] = useState(0),
    [days, period] = useState(30),
    [data, set] = useState<Report | null>(null);
  const [query, search] = useState(""),
    [filter, filterBy] = useState(""),
    [edit, open] = useState<Product | null>(null),
    [busy, wait] = useState(false),
    [msg, show] = useState(""),
    [error, fail] = useState(""),
    [current, expand] = useState("");
  const [action, confirm] = useState(""),
    [ref, tracking] = useState("");
  async function load(d = days) {
    try {
      fail("");
      wait(true);
      const report = await api(null, "?days=" + d);
      set(report);
      period(d);
    } catch (e: any) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (user?.admin) load();
  }, []);
  if (!user?.admin)
    return (
      <div className="empty">
        <Brand />
        <LockKeyhole size={42} />
        <h1>Store administration</h1>
        {!user ? (
          <a
            className="btn"
            href="/api/auth/signin?callbackUrl=%2Fadmin"
            target="_top"
          >
            Sign in as owner
          </a>
        ) : (
          <p>Only the store owner can access this panel.</p>
        )}
        <a className="link" href="/">
          Return to store
        </a>
      </div>
    );
  function change(i: number) {
    tab(i);
    search("");
    filterBy("");
    open(null);
    expand("");
    confirm("");
    show("");
    fail("");
    window.scrollTo(0, 0);
  }
  async function send(body: any, notice: string) {
    if (busy) return;
    try {
      wait(true);
      fail("");
      show("");
      await api(body);
      open(null);
      confirm("");
      show(notice);
      await load();
    } catch (e: any) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  if (!data)
    return (
      <div className="empty">
        <Brand />
        {error ? (
          <>
            <p>{error}</p>
            <button className="btn" onClick={() => load()}>
              Retry
            </button>
          </>
        ) : (
          <p>Loading store data…</p>
        )}
      </div>
    );
  const { products, orders, stats, config } = data;
  const active = products.filter((p) => p.active),
    low = active.filter((p) => p.stock <= 5).sort((a, b) => a.stock - b.stock);
  const range = orders.filter((o) => o.created >= stats.start),
    valid = range.filter(
      (o) => o.status !== "Cancelled" && o.status !== "Payment review",
    ),
    delivered = valid.filter((o) => o.status === "Delivered");
  const sessions = (kind: string) =>
    stats.counts.find((o) => o.kind === kind)?.sessions || 0;
  const visits = sessions("visit"),
    purchases = sessions("purchase");
  const conversion = visits
    ? ((100 * purchases) / visits).toFixed(1) + "%"
    : "—";
  const metricData =
    view === 0
      ? ([
          [
            "Order value",
            money(sum(valid)),
            IndianRupee,
            "Excludes cancellations",
          ],
          [
            "Orders",
            range.length,
            ShoppingBag,
            range.length - valid.length + " cancelled or in review",
          ],
          [
            "Delivered value",
            money(sum(delivered)),
            PackageCheck,
            delivered.length + " delivered",
          ],
          [
            "Avg. order value",
            money(valid.length ? sum(valid) / valid.length : 0),
            ChartNoAxesCombined,
            valid.length + " active or delivered",
          ],
        ] as const)
      : ([
          ["Sessions", visits, Users, "Browser tabs with visits"],
          [
            "Page views",
            stats.counts.find((c) => c.kind === "visit")?.n || 0,
            Eye,
            "Storefront pages",
          ],
          [
            "Conversion",
            conversion,
            MousePointerClick,
            purchases + " purchasing sessions",
          ],
          [
            "Repeat buyers",
            rankingAll(valid).filter((g) => g.orders > 1).length,
            Users,
            "2+ non-cancelled orders",
          ],
        ] as const);
  const sold = valid.flatMap((o) =>
    o.lines.map((x) => ({
      ...x,
      net: x.price * x.qty * (o.coupon === "2027" ? 0.92 : 1),
    })),
  );
  const promoOrders = valid.filter((o) => o.coupon === "2027");
  const byProduct = ranking(
    sold.map((x) => x.name),
    sold.map((x) => x.qty),
  );
  const byCategory = ranking(
    sold.map(
      (x) =>
        category(products.find((p) => p.id === x.id)?.category || "")?.name ||
        "Other",
    ),
    sold.map((x) => x.net),
  );
  const searched = orders.filter(
    (o) =>
      (!filter || o.status === filter) &&
      [o.id, o.email, o.customer, o.phone, o.city]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const listed = products.filter(
    (p) =>
      match(p, query) &&
      (!filter ||
        (filter === "low"
          ? p.active && p.stock <= 5
          : filter === "hidden"
            ? !p.active
            : p.category === filter ||
              p.condition === filter ||
              (filter === "used-gpus" &&
                p.condition === "pre-owned" &&
                partOf(p)?.id === "gpu"))),
  );
  const buyers = rankingAll(
    orders.filter(
      (o) => o.status !== "Cancelled" && o.status !== "Payment review",
    ),
  ).filter((c) =>
    (c.name + " " + c.email + " " + c.city)
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const searchBox = (
    <input
      type="search"
      placeholder={
        view === 3 ? "Search products" : "Search customers or orders"
      }
      aria-label="Search records"
      value={query}
      onChange={(e) => search(e.target.value)}
    />
  );
  async function saveProduct(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!edit) return;
    const f = new FormData(e.currentTarget),
      upload = f.get("upload") as File;
    const p = {
      ...edit,
      ...Object.fromEntries(f),
      warranty: Number(f.get("warranty")),
      mrp: Number(f.get("mrp")),
      stock: Number(f.get("stock")),
      price: Number(f.get("price")),
      active: f.has("active") ? 1 : 0,
    };
    if (p.mrp < p.price) {
      fail("MRP must be at least the selling price.");
      return;
    }
    if (upload?.size) {
      try {
        wait(true);
        p.image = (await api(upload, "?upload=1")).image;
      } catch (e: any) {
        fail(e.message);
        return;
      } finally {
        wait(false);
      }
    }
    await send({ action: "save", product: p }, "Product saved");
  }
  function saveConfig(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    send(
      {
        action: "settings",
        config: {
          ...Object.fromEntries(f),
          live: f.has("live"),
          campaign: f.has("campaign"),
        },
      },
      "Store settings saved",
    );
  }
  return (
    <div className="admin">
      <aside>
        <Brand />
        <div className="admin-tabs">
          {tabs.map((s, i) => {
            const Icon = icons[i];
            return (
              <button
                key={s}
                aria-pressed={view === i}
                onClick={() => change(i)}
              >
                <Icon size={19} />
                {s}
              </button>
            );
          })}
        </div>
        <a href="/">
          <Store size={19} />
          View store
        </a>
      </aside>
      <main>
        <div className="row admin-heading">
          <div>
            <p>
              Store admin · {config.live ? "Orders enabled" : "Preview mode"}
            </p>
            <h1>{tabs[view]}</h1>
          </div>
          <div className="inline">
            {view <= 1 && (
              <select
                aria-label="Date range"
                disabled={busy}
                value={days}
                onChange={(e) => load(Number(e.target.value))}
              >
                {[7, 30, 90].map((n) => (
                  <option key={n} value={n}>
                    Last {n} days
                  </option>
                ))}
              </select>
            )}
            <button
              className="reload"
              aria-label="Refresh data"
              disabled={busy}
              onClick={() => load()}
            >
              <RefreshCw size={18} />
            </button>
          </div>
        </div>
        {msg && (
          <button className="inline good feedback" onClick={() => show("")}>
            <Check size={17} />
            {msg}
            <X size={15} />
          </button>
        )}
        {error && (
          <p className="alert error" role="alert">
            {error}
          </p>
        )}
        {view <= 1 && (
          <>
            <div className="metrics">
              {metricData.map(([label, val, Icon, detail]) => (
                <div className="panel" key={label}>
                  <div className="row">
                    {label}
                    <Icon size={20} />
                  </div>
                  <strong>{val}</strong>
                  <small>{detail}</small>
                </div>
              ))}
            </div>
            <div className="report-grid">
              <Chart days={days} data={data} />
              {view === 0 ? (
                <div className="panel">
                  <div className="row">
                    <h3>Low stock</h3>
                    <button
                      className="link"
                      onClick={() => {
                        change(3);
                        filterBy("low");
                      }}
                    >
                      View all ({low.length})
                    </button>
                  </div>
                  {low.slice(0, 5).map((p) => (
                    <button
                      className="stock-row"
                      key={p.id}
                      onClick={() => {
                        change(3);
                        open(p);
                      }}
                    >
                      <img src={p.image} alt="" />
                      <span>{p.name}</span>
                      <b>{p.stock}</b>
                    </button>
                  ))}
                  {!low.length && <p>No products at or below five units.</p>}
                </div>
              ) : (
                <Bars
                  name="Shopping activity by session"
                  rows={[
                    "visit",
                    "product",
                    "wishlist",
                    "cart",
                    "checkout",
                    "purchase",
                  ].map((t, i) => ({
                    label: [
                      "Visits",
                      "Viewed products",
                      "Saved to wishlist",
                      "Added to cart",
                      "Opened checkout",
                      "Placed orders",
                    ][i],
                    n: sessions(t),
                  }))}
                />
              )}
            </div>
            <div className="twocol">
              {view === 0 ? (
                <>
                  <Bars name="Top products by units" rows={byProduct} />
                  <Bars
                    name="Order value by payment method"
                    price
                    rows={ranking(
                      valid.map((o) =>
                        o.gateway === "cod"
                          ? "Cash on delivery"
                          : o.gateway === "cashfree"
                            ? "Cashfree"
                            : "Razorpay",
                      ),
                      valid.map((o) => o.total),
                    )}
                  />
                  <Bars
                    name="Order value by category"
                    price
                    rows={byCategory}
                  />
                  <Bars
                    name="Order status"
                    rows={ranking(range.map((o) => o.status))}
                  />
                  <Bars
                    name="Orders by city"
                    rows={ranking(valid.map((o) => o.city))}
                  />
                </>
              ) : (
                <>
                  <Bars
                    name="Most viewed products"
                    rows={stats.views.map((r) => ({
                      ...r,
                      label:
                        products.find((p) => p.id === r.label)?.name || r.label,
                    }))}
                  />
                  <Bars name="Popular searches" rows={stats.searches} />
                  <Bars
                    name="Sales by condition"
                    rows={ranking(
                      sold.map((x) => x.condition || "Legacy"),
                      sold.map((x) => x.net),
                    )}
                    price
                  />
                  <div className="panel">
                    <h3>New Year · 2027</h3>
                    <p>
                      {promoOrders.length} orders · {money(sum(promoOrders))}{" "}
                      after discount
                    </p>
                    <p>
                      {money(promoOrders.reduce((n, o) => n + o.savings, 0))} in
                      customer savings
                    </p>
                  </div>
                  <Bars name="Sessions by device" rows={stats.devices} />
                  <Bars name="Traffic sources" rows={stats.sources} />
                </>
              )}
            </div>
            <p className="muted">
              Dates use India Standard Time. Orders are grouped by date placed.
              Preview activity is included.
            </p>
          </>
        )}
        {view === 2 && (
          <section className="panel">
            <div className="admin-actions">
              {searchBox}
              <select
                value={filter}
                aria-label="Order status"
                onChange={(e) => filterBy(e.target.value)}
              >
                <option value="">All statuses</option>
                {[...statuses, "Payment review"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <button
                className="btn small secondary"
                onClick={() =>
                  csv("orders", [
                    [
                      "Order",
                      "Date",
                      "Customer",
                      "Email",
                      "Phone",
                      "City",
                      "PIN",
                      "Status",
                      "Total INR",
                      "Coupon",
                      "Discount INR",
                      "Shipment",
                      "Payment gateway",
                      "Payment reference",
                      "Mode",
                      "Products",
                    ],
                    ...searched.map((o) => [
                      o.id,
                      dateLabel(o.created),
                      o.customer,
                      o.email,
                      o.phone,
                      o.city,
                      o.pin,
                      o.status,
                      o.total,
                      o.coupon,
                      o.savings,
                      o.tracking,
                      o.gateway,
                      o.paymentRef,
                      o.paymode,
                      o.lines.map((x) => x.name + " × " + x.qty).join(", "),
                    ]),
                  ])
                }
              >
                <Download size={17} />
                Export CSV
              </button>
            </div>
            <PendingPayments entries={data.pending} reload={() => load()} />
            {!searched.length && <p>No orders found.</p>}
            {searched.map((o) => (
              <div className="admin-order" key={o.id}>
                <button
                  className="order-brief"
                  onClick={() => {
                    expand(current === o.id ? "" : o.id);
                    tracking("");
                    confirm("");
                  }}
                >
                  <div>
                    <b>{o.id}</b>
                    <small>{dateLabel(o.created)}</small>
                  </div>
                  <span>{o.customer}</span>
                  <span className="badge">{o.status}</span>
                  <b>{money(o.total)}</b>
                </button>
                {current === o.id && (
                  <div className="order-info">
                    <p>
                      {o.email} · {o.phone}
                    </p>
                    <p>
                      {o.address}, {o.city}, {o.state} {o.pin}
                    </p>
                    {o.lines.map((x) => (
                      <div className="order-item" key={x.id}>
                        <img src={x.image} alt="" />
                        <span>
                          {x.name} × {x.qty}
                          <small>
                            {x.condition} {x.warranty}
                          </small>
                        </span>
                        <b>{money(x.qty * x.price)}</b>
                      </div>
                    ))}
                    <PaymentBadge order={o} />
                    {o.paymentRef && <p>Transaction · {o.paymentRef}</p>}
                    {o.coupon && (
                      <p>
                        Coupon {o.coupon} · saved {money(o.savings)}
                      </p>
                    )}
                    {o.tracking && <p>Shipment · {o.tracking}</p>}
                    <Dispatch
                      o={o}
                      mode={data.courier}
                      busy={busy}
                      send={send}
                    />
                    {!o.shippingLock &&
                      statuses.indexOf(o.status) >= 0 &&
                      statuses.indexOf(o.status) < 3 && (
                        <div className="admin-actions">
                          {action ? (
                            <>
                              <strong>Mark as {action.toLowerCase()}?</strong>
                              {action === "Shipped" && (
                                <input
                                  placeholder="Delhivery AWB or courier reference"
                                  value={ref}
                                  maxLength={150}
                                  onChange={(e) => tracking(e.target.value)}
                                />
                              )}
                              <button
                                className="btn small"
                                disabled={busy}
                                onClick={() =>
                                  send(
                                    {
                                      action: "status",
                                      id: o.id,
                                      status: action,
                                      tracking: ref,
                                    },
                                    "Order updated",
                                  )
                                }
                              >
                                Confirm
                              </button>
                              <button onClick={() => confirm("")}>Back</button>
                            </>
                          ) : (
                            <>
                              <button
                                className="btn small"
                                onClick={() =>
                                  confirm(
                                    statuses[statuses.indexOf(o.status) + 1],
                                  )
                                }
                              >
                                Mark{" "}
                                {statuses[
                                  statuses.indexOf(o.status) + 1
                                ].toLowerCase()}
                              </button>
                              <button
                                className="error"
                                onClick={() => confirm("Cancelled")}
                              >
                                {o.gateway === "cod"
                                  ? "Cancel & restock"
                                  : "Cancel & restock (refund separately)"}
                              </button>
                            </>
                          )}
                        </div>
                      )}
                  </div>
                )}
              </div>
            ))}
          </section>
        )}
        {view === 3 &&
          (edit ? (
            <form className="panel" onSubmit={saveProduct}>
              <div className="row">
                <h2>{edit.id ? "Edit product" : "Add product"}</h2>
                <button
                  type="button"
                  aria-label="Close product editor"
                  onClick={() => open(null)}
                >
                  <X />
                </button>
              </div>
              <div className="formgrid">
                <InventoryFields edit={edit} library={data.brandLogos} />
                <label>
                  Product name
                  <input
                    name="name"
                    defaultValue={edit.name}
                    required
                    minLength={2}
                    maxLength={120}
                  />
                </label>

                <label>
                  Available units
                  <input
                    type="number"
                    name="stock"
                    min={0}
                    max={1000000}
                    required
                    defaultValue={edit.stock}
                  />
                </label>
                <label>
                  Price in ₹
                  <input
                    type="number"
                    name="price"
                    min={1}
                    required
                    defaultValue={edit.price || ""}
                  />
                </label>
                <label>
                  MRP in ₹
                  <input
                    type="number"
                    name="mrp"
                    min={1}
                    required
                    defaultValue={edit.mrp || ""}
                  />
                </label>
                <label className="span">
                  Product description
                  <textarea
                    name="description"
                    required
                    minLength={8}
                    maxLength={2500}
                    defaultValue={edit.description}
                  />
                </label>
                <label className="span">
                  Key specs, separated by |
                  <input
                    name="specs"
                    required
                    maxLength={450}
                    defaultValue={edit.specs}
                    placeholder="16 GB | DDR5 | Black"
                  />
                </label>
                <label className="span">
                  Product photo · JPG, PNG or WebP up to 4 MB
                  {edit.image && (
                    <img src={edit.image} width="80" alt="Current product" />
                  )}
                  <input
                    type="file"
                    name="upload"
                    accept="image/png,image/jpeg,image/webp"
                    required={!edit.image}
                  />
                </label>
                <label className="inline span">
                  <input
                    type="checkbox"
                    name="active"
                    defaultChecked={!!edit.active}
                  />
                  Visible in store
                </label>
              </div>
              <button className="btn" disabled={busy}>
                {busy ? "Saving…" : "Save product"}
              </button>
            </form>
          ) : (
            <section className="panel">
              <div className="admin-actions">
                {searchBox}
                <select
                  aria-label="Inventory filter"
                  value={filter}
                  onChange={(e) => filterBy(e.target.value)}
                >
                  <option value="">All products</option>
                  <option value="hidden">Hidden products</option>
                  <option value="new">New</option>
                  <option value="pre-owned">Pre-owned</option>
                  <option value="used-gpus">Pre-owned GPUs</option>
                  <option value="low">Low stock</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  className="btn small"
                  onClick={() => {
                    open(blank);
                    show("");
                  }}
                >
                  <Plus size={17} />
                  Add product
                </button>
                <button
                  className="link"
                  onClick={() =>
                    csv("stock", [
                      [
                        "Brand",
                        "Product",
                        "Category",
                        "Part",
                        "Condition",
                        "Warranty",
                        "Attributes",
                        "INR",
                        "MRP",
                        "Stock",
                        "Visible",
                      ],
                      ...listed.map((p) => [
                        p.brand,
                        p.name,
                        p.category,
                        partOf(p)?.label || "",
                        conditionName(p),
                        warrantyLabel(p),
                        p.attributes || "",
                        p.price,
                        p.mrp,
                        p.stock,
                        p.active,
                      ]),
                    ])
                  }
                >
                  Export CSV
                </button>
              </div>
              <BrandLibrary library={data.brandLogos} send={send} busy={busy} />
              {!listed.length && <p>No matching products.</p>}
              {listed.map((p) => (
                <button
                  className="inventory"
                  key={p.id}
                  onClick={() => {
                    open(p);
                    show("");
                    window.scrollTo(0, 0);
                  }}
                >
                  <img src={p.image} alt="" />
                  <span>
                    <b>
                      {p.brand} {p.name}
                    </b>
                    <small>
                      {conditionName(p)} ·{" "}
                      {partOf(p)?.label || category(p.category)?.name}{" "}
                      {warrantyLabel(p) && " · " + warrantyLabel(p)}
                      {!p.active && " · Hidden"}
                    </small>
                  </span>
                  <b>{money(p.price)}</b>
                  <span className={p.stock <= 5 ? "error" : ""}>
                    {p.stock} units
                  </span>
                  <Pencil size={17} />
                </button>
              ))}
            </section>
          ))}
        {view === 4 && (
          <div className="panel">
            {searchBox}
            <p>{buyers.length} customers · All non-cancelled orders</p>
            {buyers.map((c) => (
              <div key={c.email} className="customer-row">
                <div>
                  <b>{c.name}</b>
                  <small>{c.email}</small>
                </div>
                <span>{c.city}</span>
                <span>{c.orders} orders</span>
                <strong>{money(c.total)}</strong>
              </div>
            ))}
          </div>
        )}
        {view === 6 && <CommunityAdmin data={data} busy={busy} send={send} />}
        {view === 5 && (
          <form className="panel" onSubmit={saveConfig}>
            <h2>Store settings</h2>
            <div className="formgrid">
              <label className="span">
                Customer support email
                <input
                  type="email"
                  name="support"
                  defaultValue={config.support}
                  maxLength={160}
                />
              </label>
              <label className="span">
                Delivery terms
                <textarea
                  required
                  name="shipping"
                  minLength={8}
                  maxLength={1500}
                  defaultValue={config.shipping}
                />
              </label>
              <label className="span">
                Additional return instructions · shown after the 48-hour return
                and five-day replacement terms
                <textarea
                  name="returns"
                  required
                  minLength={8}
                  maxLength={1500}
                  defaultValue={config.returns}
                />
              </label>
            </div>
            <h3>Shipping & offers</h3>
            <p>
              Delhivery · {data.courier} mode. Manage AWBs in confirmed orders.
            </p>
            <label className="inline check">
              <input
                type="checkbox"
                name="campaign"
                defaultChecked={config.campaign}
              />
              New Year sale · 8% off with code 2027, including COD
            </label>
            <h3>Payments</h3>
            <p>
              Cash on delivery is available.{" "}
              {data.methods.mode === "test" ? "Sandbox" : "Live"} configuration
            </p>
            <p>
              Razorpay · {data.methods.razorpay ? "Configured" : "Inactive"}{" "}
              &nbsp; Cashfree ·{" "}
              {data.methods.cashfree ? "Configured" : "Inactive"}
            </p>
            <p>
              Online refunds must be processed separately in the payment
              dashboard.
            </p>
            <h3>Orders & search visibility</h3>
            <p className="alert">
              <TriangleAlert size={21} />
              Replace or hide sample products, verify prices and stock, and
              review your policies before launch. Checkout uses free shipping
              with cash on delivery and configured online gateways.
            </p>
            <label className="inline check">
              <input type="checkbox" name="live" defaultChecked={config.live} />
              Enable customer orders and allow search indexing
            </label>
            <p>
              Site access is managed separately. The site must be public before
              customers and search engines can reach it.
            </p>
            <div className="inline">
              <a href="/sitemap.xml" target="_blank" className="link">
                Sitemap
              </a>
              <a href="/robots.txt" target="_blank" className="link">
                Robots.txt
              </a>
            </div>
            <p className="inline">
              <ShieldCheck size={19} />
              Administration is restricted to the owner account.
            </p>
            <button className="btn" disabled={busy}>
              Save settings
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
function rankingAll(list: Order[]) {
  const rows = new Map<
    string,
    { email: string; name: string; city: string; orders: number; total: number }
  >();
  list.forEach((o) => {
    const row = rows.get(o.email) || {
      email: o.email,
      name: o.customer,
      city: o.city,
      total: 0,
      orders: 0,
    };
    row.total += o.total;
    row.orders++;
    rows.set(o.email, row);
  });
  return [...rows.values()].sort((a, b) => b.total - a.total);
}
