"use client";
import { useState, useEffect, useRef, useMemo, type FormEvent } from "react";
import {
  Search,
  ChevronDown,
  ChevronRight,
  UserRound,
  Heart,
  ShoppingCart,
  LayoutGrid,
  Flame,
  X,
  Menu,
  Package,
  LogOut,
  LayoutDashboard,
  SlidersHorizontal,
  Check,
  Plus,
  Minus,
  Trash2,
  Truck,
  Wallet,
  Headphones,
  PackageOpen,
  ShoppingBag,
  Tag,
  Box,
} from "lucide-react";
import {
  category,
  categories,
  match,
  discount,
  money,
  imagePath,
  type Product,
  type Settings,
  type User,
  type Order,
  dateLabel,
  statuses,
} from "../lib/catalog";
import { Brand } from "./brand";
import { Compare, Guide } from "./comparison";
import Hero from "./Hero";
import {
  parts,
  partOf,
  gpu,
  used,
  conditionName,
  warrantyLabel,
} from "../lib/parts";
import { collection, gpuInfo } from "../lib/collections";
import { quote, couponCode } from "../lib/promo";
import type { Member, Review } from "../lib/social";
import {
  Community,
  ProductIdentity,
  Reviews,
  Details,
  Policy,
  GpuGuide,
  DealStrip,
  Coupon,
} from "./ShopExtras";
import { api, track, session } from "./api-client";
type Cart = Record<string, number>;
type Props = {
  members: Member[];
  reviews: Review[];
  path: string;
  products: Product[];
  config: Settings;
  user: User | null;
};
const productLink = (p: Product) => "/product/" + p.id;
const full = (p: Product) => p.brand + " " + p.name;
const signIn = (to: string) =>
  "/api/auth/signin?callbackUrl=" + encodeURIComponent(to);
function useSaved<T>(key: string, initial: T) {
  const [v, set] = useState<T>(initial),
    [ready, init] = useState(false);
  useEffect(() => {
    try {
      const s = localStorage.getItem(key);
      if (s) set(JSON.parse(s));
    } catch {}
    init(true);
  }, [key]);
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem(key, JSON.stringify(v));
      } catch {}
  }, [key, v, ready]);
  return [v, set, ready] as const;
}
export function Empty({
  label,
  children,
}: {
  label: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="empty">
      <PackageOpen size={45} />
      <h2>{label}</h2>
      {children || (
        <a className="btn" href="/shop">
          Explore products
        </a>
      )}
    </div>
  );
}
function SectionHead({
  title,
  link,
  label = "View all",
}: {
  title: string;
  link?: string;
  label?: string;
}) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      {link && (
        <a href={link}>
          {label}
          <ChevronRight size={18} />
        </a>
      )}
    </div>
  );
}
function Price({ p }: { p: Product }) {
  return (
    <div className="prices">
      <strong>{money(p.price)}</strong>
      {p.mrp > p.price && <del>{money(p.mrp)}</del>}
    </div>
  );
}
function Qty({
  qty,
  limit,
  set,
}: {
  qty: number;
  limit: number;
  set: (n: number) => void;
}) {
  return (
    <div className="qty">
      <button
        type="button"
        aria-label="Reduce quantity"
        disabled={qty <= 1}
        onClick={() => set(qty - 1)}
      >
        <Minus size={15} />
      </button>
      {qty}
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={qty >= Math.min(10, limit)}
        onClick={() => set(qty + 1)}
      >
        <Plus size={15} />
      </button>
    </div>
  );
}
export default function Shop({
  path,
  products,
  config,
  user,
  reviews,
  members,
}: Props) {
  const [, section, key] = path.split("/"),
    current =
      section === "product" ? products.find((p) => p.id === key) : undefined,
    group = collection(section),
    cat = category(group.graphics ? "pc-components" : current?.category || key);
  const [part, type] = useState(""),
    [chip, setChip] = useState(""),
    [memory, setMemory] = useState(""),
    [condition, setCondition] = useState("");
  const usedCards = products.filter((p) => gpu(p) && used(p));
  const [menu, show] = useState(""),
    [term, query] = useState(""),
    [notice, notify] = useState(""),
    [search, setSearch] = useState("");
  const [cart, saveCart, ready] = useSaved<Cart>("jh-bag", {}),
    [saved, save] = useSaved<string[]>("jh-hearts", []);
  const [brand, choose] = useState(""),
    [sort, sortBy] = useState(section === "deals" ? "discount" : ""),
    [filter, setFilter] = useState(""),
    [stock, available] = useState(false),
    [limit, max] = useState(""),
    [qty, setQty] = useState(1);
  const field = useRef<HTMLInputElement>(null),
    timer = useRef<any>(null),
    drawer = useRef<HTMLDialogElement>(null);
  const lines = products.filter((p) => cart[p.id] > 0);
  const count = lines.reduce((sum, p) => sum + cart[p.id], 0),
    total = lines.reduce((sum, p) => sum + p.price * cart[p.id], 0);
  const [savedCode, setCode] = useSaved("jh-coupon", "");
  const {
    coupon,
    savings,
    total: payable,
  } = quote(
    total,
    config.campaign && savedCode === couponCode ? savedCode : "",
    config.campaign,
  );
  const problem = lines.some((p) => p.stock < cart[p.id]);
  function toast(s: string) {
    notify(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => notify(""), 2800);
  }
  useEffect(() => {
    const t =
      new URL(location.href).searchParams.get("q")?.trim().slice(0, 100) || "";
    if (section === "search") {
      setSearch(t);
      query(t);
      if (t && !/@|\d{9}/.test(t)) track("search", t);
    }
    track("visit", path);
    if (current) track("product", current.id);
    if (section === "checkout") track("checkout");
    const keydown = (e: KeyboardEvent) => {
      if (e.key === "Escape") show("");
      if (
        e.key === "/" &&
        !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName)
      ) {
        e.preventDefault();
        field.current?.focus();
      }
    };
    const outside = (e: MouseEvent) => {
      if (!(e.target as Element).closest(".popover-parent"))
        show((v) => (v === "cart" ? v : ""));
    };
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("keydown", keydown);
    document.addEventListener("click", outside);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("keydown", keydown);
      document.removeEventListener("click", outside);
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  useEffect(() => {
    if (menu === "cart") {
      drawer.current?.showModal();
      document.body.style.overflow = "hidden";
    } else {
      drawer.current?.close();
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [menu]);
  function toggle(v: string) {
    show(menu === v ? "" : v);
  }
  function heart(p: Product) {
    const had = saved.includes(p.id);
    save(had ? saved.filter((i) => i !== p.id) : [...saved, p.id]);
    if (!had) track("wishlist", p.id);
    toast(had ? "Removed from wishlist" : "Saved to wishlist");
  }
  function change(p: Product, n: number) {
    const c = { ...cart };
    if (!n) delete c[p.id];
    else c[p.id] = Math.min(n, p.stock, 10);
    saveCart(c);
  }
  function add(p: Product, q = 1, buy = false) {
    if (!p.stock) return;
    const amount = Math.min((cart[p.id] || 0) + q, p.stock, 10);
    const c = { ...cart, [p.id]: amount };
    saveCart(c);
    track("cart", p.id);
    if (buy) {
      localStorage.setItem("jh-bag", JSON.stringify(c));
      location.assign("/checkout");
    } else show("cart");
  }
  const deals = products
    .filter((p) => discount(p) >= 20)
    .sort((a, b) => discount(b) - discount(a));
  const options = products.filter((p) => match(p, term)).slice(0, 5);
  const heartBtn = (p: Product) => (
    <button
      className={"heart " + (saved.includes(p.id) ? "loved" : "")}
      aria-label={
        (saved.includes(p.id) ? "Remove from" : "Add to") +
        " wishlist: " +
        p.name
      }
      aria-pressed={saved.includes(p.id)}
      onClick={() => heart(p)}
    >
      <Heart size={20} fill={saved.includes(p.id) ? "currentColor" : "none"} />
    </button>
  );
  const cards = (items: Product[]) => (
    <div className="product-grid">
      {items.map((p) => (
        <article key={p.id} className="product">
          <div className="pic">
            <a href={productLink(p)}>
              <img loading="lazy" src={p.image} alt={full(p)} />
            </a>
            {discount(p) > 0 && (
              <span className="discount">{discount(p)}% off</span>
            )}
            {heartBtn(p)}
          </div>
          <div className="product-copy">
            <ProductIdentity p={p} />
            <a className="product-title" href={productLink(p)}>
              {p.name}
            </a>
            <div className="row">
              <Price p={p} />
              <button
                disabled={!p.stock}
                className="add"
                aria-label={"Add " + full(p) + " to cart"}
                onClick={() => add(p)}
              >
                {p.stock ? <ShoppingCart size={19} /> : "Sold out"}
              </button>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
  const menuLinks = (
    <>
      <a href="/shop">
        <Box size={19} />
        All products
      </a>
      <a className="accent" href="/pre-owned-gpu">
        Pre-owned GPUs
      </a>
      <a href="/new-gpu">New GPUs</a>
      <a href="/community">Brands & creators</a>
      {categories.map((c) => (
        <a key={c.id} href={"/category/" + c.id}>
          <img src={imagePath(c.img)} alt="" />
          {c.name}
        </a>
      ))}
      <a className="accent" href="/deals">
        <Flame size={19} />
        Today's Deals
      </a>
    </>
  );
  const accountLinks = (
    <>
      {user ? (
        <div className="profile">
          <strong>{user.name}</strong>
          <small>{user.email}</small>
        </div>
      ) : (
        <a href={signIn(path)} target="_top">
          <UserRound size={18} />
          Sign in with Google
        </a>
      )}
      <a href="/orders">
        <Package size={18} />
        My orders
      </a>
      <a href="/wishlist">
        <Heart size={18} />
        Wishlist
      </a>
      <a href="/help">
        <Headphones size={18} />
        Help & returns
      </a>
      {user?.admin && (
        <a href="/admin">
          <LayoutDashboard size={18} />
          Admin panel
        </a>
      )}
      {user && (
        <a href="/api/auth/signout?callbackUrl=/" target="_top">
          <LogOut size={18} />
          Sign out
        </a>
      )}
    </>
  );
  const bag = (
    <>
      {lines.map((p) => (
        <div key={p.id} className="bag-line">
          <a href={productLink(p)}>
            <img src={p.image} alt="" />
          </a>
          <div>
            <a href={productLink(p)}>{full(p)}</a>
            <small className="jh-line">
              {conditionName(p)}{" "}
              {warrantyLabel(p) && " · " + warrantyLabel(p) + " warranty"}
            </small>
            <strong>{money(cart[p.id] * p.price)}</strong>
            <Qty qty={cart[p.id]} set={(n) => change(p, n)} limit={p.stock} />
            {cart[p.id] > p.stock && (
              <p className="error">Only {p.stock} left</p>
            )}
          </div>
          <button
            type="button"
            aria-label={"Remove " + p.name}
            onClick={() => change(p, 0)}
          >
            <Trash2 size={18} />
          </button>
        </div>
      ))}
      {problem && (
        <p className="error">Adjust quantities to match available stock.</p>
      )}
    </>
  );
  const summary = (
    <div className="totals">
      <div className="row">
        Subtotal <b>{money(total)}</b>
      </div>
      <div className="row">
        Shipping <b>Free</b>
      </div>
      {!!savings && (
        <div className="row good">
          2027 · 8% off <b>−{money(savings)}</b>
        </div>
      )}
      <div className="row">
        Total <b>{money(payable)}</b>
      </div>
    </div>
  );
  function listing() {
    const base =
      section === "deals"
        ? deals
        : section === "wishlist"
          ? products.filter((p) => saved.includes(p.id))
          : cat
            ? products.filter((p) => p.category === cat.id && group.matches(p))
            : products.filter((p) => match(p, search));
    const showGpu = group.graphics || part === "gpu";
    const gpuProducts = base.filter(gpu);
    const filtered = base.filter(
      (p) =>
        (!part || partOf(p)?.id === part) &&
        (!condition || p.condition === condition) &&
        (!chip || gpuInfo(p).chip === chip) &&
        (!memory || gpuInfo(p).memory === memory) &&
        (!brand || brand === p.brand) &&
        (!filter || p.category === filter) &&
        (!stock || p.stock > 0) &&
        (!limit || p.price <= Number(limit)),
    );
    if (sort)
      filtered.sort((a, b) =>
        sort === "asc"
          ? a.price - b.price
          : sort === "desc"
            ? b.price - a.price
            : sort === "discount"
              ? discount(b) - discount(a)
              : a.name.localeCompare(b.name),
      );
    const title =
      (group.graphics
        ? group.title
        : cat
          ? [group.label, cat.name].filter(Boolean).join(" ")
          : "") ||
      (
        {
          deals: "Today's Deals",
          wishlist: "My Wishlist",
          search: "Search results" + (search ? " for “" + search + "”" : ""),
        } as Record<string, string>
      )[section] ||
      "All Products";
    function clear() {
      type("");
      setMemory("");
      setChip("");
      setCondition("");
      choose("");
      setFilter("");
      available(false);
      max("");
      sortBy("");
    }
    return (
      <section className="subpage">
        <div className="crumb">
          <a href="/">Home</a>
          <ChevronRight />
          {title}
        </div>
        <h1>{title}</h1>
        <p>
          {(group.graphics ? group.description : cat?.desc) ||
            (section === "deals"
              ? "Save 20% or more on selected products."
              : "")}
        </p>

        {group.graphics && config.campaign && <DealStrip />}
        {cat && (
          <div className="jh-types">
            <div className="jh-segment">
              {[
                ["category", "All"],
                ["new", "New"],
                ["pre-owned", "Pre-owned"],
              ].map(([s, title]) => (
                <a
                  key={s}
                  aria-current={
                    s === (group.condition || "category") ? "page" : undefined
                  }
                  href={
                    group.graphics && s !== "category"
                      ? "/" + s + "-gpu"
                      : "/" + s + "/" + cat.id
                  }
                >
                  {group.graphics && s === "category" ? "PC parts" : title}
                </a>
              ))}
            </div>
            {cat.id === "pc-components" && !group.graphics && (
              <div className="jh-jump">
                <a href="/pre-owned-gpu">Pre-owned GPUs ↗</a>
                <a href="/new-gpu">New GPUs ↗</a>
              </div>
            )}
            {!group.graphics &&
              parts.filter((t) => t.dept === cat.id).length > 1 && (
                <div className="jh-chips">
                  <button aria-pressed={!part} onClick={clear}>
                    All types
                  </button>
                  {parts
                    .filter((t) => t.dept === cat.id)
                    .map((t) => (
                      <button
                        aria-pressed={part === t.id}
                        key={t.id}
                        onClick={() => {
                          clear();
                          type(t.id);
                        }}
                      >
                        {t.label}
                      </button>
                    ))}
                </div>
              )}
          </div>
        )}
        {section === "wishlist" && !base.length ? (
          <Empty label="Your wishlist is empty" />
        ) : (
          <>
            <div className="filters">
              <SlidersHorizontal size={19} />
              {!cat && (
                <select
                  aria-label="Condition"
                  value={condition}
                  onChange={(e) => setCondition(e.target.value)}
                >
                  <option value="">All conditions</option>
                  <option value="new">New</option>
                  <option value="pre-owned">Pre-owned</option>
                </select>
              )}
              {showGpu && (
                <>
                  <select
                    aria-label="Chipset"
                    value={chip}
                    onChange={(e) => setChip(e.target.value)}
                  >
                    <option value="">All chipsets</option>
                    {["NVIDIA", "AMD", "Intel"].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <select
                    aria-label="VRAM"
                    value={memory}
                    onChange={(e) => setMemory(e.target.value)}
                  >
                    <option value="">Any VRAM</option>
                    {[
                      ...new Set(
                        gpuProducts
                          .map((p) => gpuInfo(p).memory)
                          .filter(Boolean),
                      ),
                    ]
                      .sort((a, b) => parseInt(a) - parseInt(b))
                      .map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                  </select>
                </>
              )}
              {!cat && (
                <select
                  aria-label="Filter by category"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
              <select
                aria-label="Brand"
                value={brand}
                onChange={(e) => choose(e.target.value)}
              >
                <option value="">All brands</option>
                {[
                  ...new Set(
                    base
                      .filter((p) => !part || partOf(p)?.id === part)
                      .map((p) => p.brand),
                  ),
                ]
                  .sort()
                  .map((b) => (
                    <option key={b}>{b}</option>
                  ))}
              </select>
              <input
                aria-label="Maximum price"
                type="number"
                placeholder="Max ₹"
                min={1}
                value={limit}
                onChange={(e) => max(e.target.value)}
              />
              <label>
                <input
                  type="checkbox"
                  checked={stock}
                  onChange={(e) => available(e.target.checked)}
                />
                In stock
              </label>
              <button className="link" onClick={clear}>
                Reset
              </button>
              <select
                aria-label="Sort by"
                value={sort}
                onChange={(e) => sortBy(e.target.value)}
              >
                <option value="">Featured</option>
                <option value="asc">Price low to high</option>
                <option value="desc">Price high to low</option>
                <option value="discount">Biggest discount</option>
                <option value="name">Name A–Z</option>
              </select>
            </div>
            <p className="muted">
              {filtered.length} product{filtered.length === 1 ? "" : "s"}
            </p>
            {filtered.length ? (
              cards(filtered)
            ) : (
              <Empty
                label={
                  group.graphics && !base.length
                    ? "No " +
                      group.label.toLowerCase() +
                      " GPUs listed right now"
                    : "No products found"
                }
              >
                {base.length ? (
                  <button className="btn" onClick={clear}>
                    Clear filters
                  </button>
                ) : (
                  <a
                    href={
                      group.graphics
                        ? group.pre
                          ? "/new-gpu"
                          : "/pre-owned-gpu"
                        : "/shop"
                    }
                    className="btn"
                  >
                    {group.graphics
                      ? group.pre
                        ? "Browse new GPUs"
                        : "Browse pre-owned GPUs"
                      : "Browse all products"}
                  </a>
                )}
              </Empty>
            )}
          </>
        )}
        {group.graphics ? (
          <GpuGuide pre={group.pre} />
        ) : (
          cat && <Guide id={cat.id} />
        )}
      </section>
    );
  }
  function detail(p: Product) {
    const related = products
      .filter((v) => v.category === p.category && v.id !== p.id)
      .slice(0, 4);
    return (
      <section className="subpage">
        <div className="crumb">
          <a href="/">Home</a>
          <ChevronRight />
          <a href={"/category/" + p.category}>{cat?.name}</a>
          <ChevronRight />
          {p.name}
        </div>
        <div className="detail">
          <div className="detail-image">
            <img src={p.image} alt={full(p)} />
            {heartBtn(p)}
          </div>
          <div className="detail-text">
            <ProductIdentity p={p} />
            <h1>{p.name}</h1>
            <div className="inline">
              <Price p={p} />
              {discount(p) > 0 && (
                <span className="discount">{discount(p)}% off</span>
              )}
            </div>
            <p>{p.description}</p>
            {gpu(p) && (
              <a
                className="link"
                href={used(p) ? "/pre-owned-gpu" : "/new-gpu"}
              >
                All {conditionName(p).toLowerCase()} graphics cards →
              </a>
            )}
            <ul className="specs">
              {p.specs.split("|").map((s) => (
                <li key={s}>{s.trim()}</li>
              ))}
            </ul>
            <b className={p.stock ? "good" : "error"}>
              {p.stock
                ? p.stock < 6
                  ? "Only " + p.stock + " left"
                  : "In stock"
                : "Out of stock"}
            </b>
            {p.stock > 0 && (
              <div className="buy">
                <Qty qty={qty} set={setQty} limit={p.stock} />
                <button className="btn" onClick={() => add(p, qty)}>
                  <ShoppingCart size={19} />
                  Add to cart
                </button>
                <button className="btn dark" onClick={() => add(p, qty, true)}>
                  Buy now
                </button>
              </div>
            )}
            <div className="inline muted">
              <Truck size={19} />
              Free shipping <Wallet size={19} />
              Cash on delivery
            </div>
            <Details p={p} />
            <Compare
              product={p}
              options={products.filter(
                (v) =>
                  v.category === p.category &&
                  v.id !== p.id &&
                  (!gpu(p) || gpu(v)),
              )}
            />
            <details>
              <summary>Shipping & returns</summary>
              <p>{config.shipping}</p>
              <Policy />
              <p>{config.returns}</p>
              <a href="/help" className="link">
                Contact support
              </a>
            </details>
          </div>
        </div>
        <Reviews rows={reviews} product={p.id} signed={!!user} />
        {related.length > 0 && (
          <>
            <SectionHead title="You may also like" />
            {cards(related)}
          </>
        )}
      </section>
    );
  }
  return (
    <>
      <header>
        <div className="wrap top">
          <div className="mobile-only popover-parent">
            <button aria-label="Open menu" onClick={() => toggle("mobile")}>
              <Menu />
            </button>
            {menu === "mobile" && <div className="popover">{menuLinks}</div>}
          </div>
          <Brand />
          <form
            className="search popover-parent"
            role="search"
            action="/search"
          >
            <button aria-label="Search">
              <Search size={21} />
            </button>
            <input
              ref={field}
              type="search"
              value={term}
              onChange={(e) => {
                query(e.target.value);
                show("search");
              }}
              onFocus={() => show("search")}
              maxLength={100}
              name="q"
              placeholder="Search for products, brands and more..."
              autoComplete="off"
              aria-label="Search products"
            />
            <kbd>/</kbd>
            {menu === "search" && (
              <div className="popover suggestions">
                {!term.trim() ? (
                  <>
                    <strong>Popular searches</strong>
                    {[
                      "Gaming controllers",
                      "Graphics card",
                      "iPhone",
                      "DDR5",
                      "Bluetooth",
                    ].map((t) => (
                      <a
                        key={t}
                        href={
                          "/search?q=" +
                          encodeURIComponent(
                            t === "Gaming controllers" ? "controller" : t,
                          )
                        }
                      >
                        <Search size={16} />
                        {t}
                      </a>
                    ))}
                  </>
                ) : (
                  <>
                    {options.map((p) => (
                      <a key={p.id} href={productLink(p)}>
                        <img src={p.image} alt="" />
                        <span>{full(p)}</span>
                        <strong>{money(p.price)}</strong>
                      </a>
                    ))}
                    {!options.length ? (
                      <p>No matches. Try a brand or model.</p>
                    ) : (
                      <button className="link">See all results</button>
                    )}
                  </>
                )}
              </div>
            )}
          </form>
          <div className="tools">
            <div className="popover-parent">
              <button
                aria-label="Account menu"
                className="account"
                aria-expanded={menu === "account"}
                onClick={() => toggle("account")}
              >
                <UserRound />
                <span>Account</span>
                <ChevronDown size={16} />
              </button>
              {menu === "account" && (
                <div className="popover right">{accountLinks}</div>
              )}
            </div>
            <i />
            <a
              className="counter"
              href="/wishlist"
              aria-label={"Wishlist, " + saved.length + " items"}
            >
              <Heart />
              {saved.length > 0 && <small>{saved.length}</small>}
            </a>
            <button
              className="counter cart-button"
              aria-label={"Cart, " + count + " items"}
              onClick={() => show("cart")}
            >
              <ShoppingCart />
              <small>{count}</small>
            </button>
          </div>
        </div>
        <nav>
          <div className="wrap">
            <div className="popover-parent">
              <button
                onClick={() => toggle("categories")}
                aria-expanded={menu === "categories"}
              >
                <LayoutGrid size={19} />
                All Categories
                <ChevronDown size={16} />
              </button>
              {menu === "categories" && (
                <div className="popover">{menuLinks}</div>
              )}
            </div>
            <i />
            <a className="accent jh-nav" href="/pre-owned-gpu">
              Pre-owned GPUs
            </a>
            {categories.map((c) => (
              <a
                key={c.id}
                className={cat === c ? "accent" : ""}
                href={"/category/" + c.id}
              >
                {c.name}
              </a>
            ))}
            <a className="deals" href="/deals">
              <Flame size={18} fill="currentColor" />
              Today's Deals
            </a>
          </div>
        </nav>
      </header>
      <main className="wrap">
        {path === "/" ? (
          <>
            <Hero campaign={config.campaign} />
            {config.campaign && <DealStrip />}
            {usedCards.length > 0 && (
              <section>
                <SectionHead
                  title="Pre-owned graphics cards"
                  link="/pre-owned-gpu"
                  label="All GPUs"
                />
                {cards(usedCards.slice(0, 4))}
              </section>
            )}
            <section>
              <SectionHead
                title="Shop by Category"
                link="/shop"
                label="View all"
              />
              <div className="categories">
                {categories.map((c) => (
                  <div className="jh-dept" key={c.id}>
                    <a href={"/category/" + c.id}>
                      <div>
                        <img src={imagePath(c.img)} alt="" />
                      </div>
                      <b>{c.name}</b>
                    </a>
                    <div className="jh-split">
                      <a href={"/new/" + c.id}>New</a>
                      <a href={"/pre-owned/" + c.id}>Pre-owned</a>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <section>
              <SectionHead title="Featured Products" link="/shop" />
              {cards(
                products
                  .filter((p) => !usedCards.slice(0, 4).includes(p))
                  .slice(0, 8),
              )}
            </section>
            {deals.length > 0 && (
              <section>
                <SectionHead
                  title="Top Deals"
                  link="/deals"
                  label="All deals"
                />
                {cards(
                  deals
                    .filter((p) => !products.slice(0, 8).includes(p))
                    .concat(
                      deals.filter((p) => products.slice(0, 8).includes(p)),
                    )
                    .slice(0, 4),
                )}
              </section>
            )}
            <section className="jh-hub">
              <div>
                <h2>New or pre-owned GPU?</h2>
                <p>
                  Compare graphics cards at JangraHub by chipset, video memory
                  and price. Check the listed warranty and the space inside your
                  case before ordering.
                </p>
              </div>
              <div className="jh-jump">
                <a href="/pre-owned-gpu">Pre-owned GPUs · 2–3 months ↗</a>
                <a href="/new-gpu">New GPUs · 1–3 years ↗</a>
              </div>
            </section>
          </>
        ) : section === "community" ? (
          <Community members={members} support={config.support} />
        ) : current ? (
          detail(current)
        ) : section === "orders" ? (
          <Orders user={user} />
        ) : section === "checkout" ? (
          <Checkout
            {...{
              user,
              config,
              lines,
              cart,
              summary,
              bag,
              ready,
              problem,
              coupon,
              savings,
              setCode,
              payable,
            }}
            clear={() => {
              setCode("");
              saveCart({});
            }}
          />
        ) : ["help", "privacy"].includes(section) ? (
          <Help config={config} privacy={section === "privacy"} />
        ) : (
          listing()
        )}
      </main>
      <footer>
        <div className="wrap">
          <div className="footgrid">
            <div>
              <Brand />
              <p>PC parts, mobile tech and gaming gear in India.</p>
            </div>
            <div>
              <b>Shop</b>
              <a href="/pre-owned-gpu">Pre-owned GPUs</a>
              <a href="/new-gpu">New GPUs</a>
              {categories.slice(0, 3).map((c) => (
                <a key={c.id} href={"/category/" + c.id}>
                  {c.name}
                </a>
              ))}
            </div>
            <div>
              <b>Explore</b>
              <a href="/community">Brands & creators</a>
              {categories.slice(3).map((c) => (
                <a key={c.id} href={"/category/" + c.id}>
                  {c.name}
                </a>
              ))}
            </div>
            <div>
              <b>Support</b>
              <a href="/orders">Track orders</a>
              <a href="/help">Shipping & returns</a>
              <a href="/privacy">Privacy</a>
              {user?.admin && <a href="/admin">Admin panel</a>}
            </div>
          </div>
          <div className="copyright">
            © {new Date().getFullYear()} JangraHub
            {!config.live && <span>Preview store · Sample catalog</span>}
          </div>
        </div>
      </footer>
      <dialog
        ref={drawer}
        className="cart"
        onCancel={() => show("")}
        onClick={(e) => {
          if (e.target === drawer.current) show("");
        }}
      >
        <div className="cart-inner">
          <div className="row">
            <h2>Your cart ({count})</h2>
            <button aria-label="Close cart" onClick={() => show("")}>
              <X />
            </button>
          </div>
          {lines.length ? (
            <>
              <div className="bag-items">{bag}</div>
              {config.campaign && (
                <Coupon code={coupon} set={setCode} savings={savings} />
              )}
              {summary}
              <button
                disabled={problem}
                className="btn wide"
                onClick={() => location.assign("/checkout")}
              >
                <ShoppingBag size={19} />
                Checkout
              </button>
              <button className="link wide" onClick={() => show("")}>
                Continue shopping
              </button>
            </>
          ) : (
            <Empty label="Your cart is empty" />
          )}
        </div>
      </dialog>
      {notice && (
        <div className="notice" role="status">
          <Check size={18} />
          {notice}
        </div>
      )}
    </>
  );
}
import { Orders, Checkout, Help } from "./customer";
