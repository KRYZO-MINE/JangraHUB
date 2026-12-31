"use client";
import { useState, type FormEvent } from "react";
import {
  Star,
  ShieldCheck,
  TicketPercent,
  ArrowUpRight,
  CheckCircle2,
} from "lucide-react";
import type { Review, Member } from "../lib/social";
import { type Product, dateLabel, money } from "../lib/catalog";
import { attrs, used, conditionName, logos, warrantyLabel } from "../lib/parts";
import { couponCode } from "../lib/promo";
import { api } from "./api-client";
export function DealStrip() {
  const [copied, set] = useState(false);
  return (
    <div className="jh-ribbon">
      <TicketPercent size={19} />
      <span>
        New Year sale <strong>· 8% off</strong>
      </span>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(couponCode);
            set(true);
            setTimeout(() => set(false), 1800);
          } catch {
            set(false);
          }
        }}
      >
        {copied ? "Copied ✓" : "Code 2027"}
      </button>
      <a href="/shop">
        Shop now <ArrowUpRight size={15} />
      </a>
    </div>
  );
}
export function Coupon({
  code,
  set,
  savings,
  busy = false,
}: {
  code: string;
  set: (s: string) => void;
  savings: number;
  busy?: boolean;
}) {
  const [v, change] = useState(""),
    [error, fail] = useState("");
  function apply() {
    if (code) {
      set("");
      change("");
      fail("");
      return;
    }
    if (v.trim() !== couponCode) {
      fail("That code is invalid. For 8% off, enter 2027.");
      return;
    }
    set(couponCode);
    fail("");
  }
  return (
    <div className="jh-coupon">
      <strong>
        <TicketPercent size={18} />
        {code
          ? "New Year savings · " + money(savings)
          : "New Year sale · 8% off"}
      </strong>
      <div>
        <input
          aria-label="Coupon code"
          maxLength={15}
          disabled={!!code || busy}
          value={code || v}
          onChange={(e) => {
            change(e.target.value);
            fail("");
          }}
          placeholder="Enter code 2027"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
        />
        <button
          type="button"
          className="btn small"
          disabled={busy}
          onClick={apply}
        >
          {code ? "Remove" : "Apply"}
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  );
}
export function ProductIdentity({ p }: { p: Product }) {
  const marks = logos(p),
    term = warrantyLabel(p);
  return (
    <div className="jh-id">
      <div className="jh-marks">
        {marks.map((m) => (
          <img key={m.path} src={m.path} alt={m.brand} title={m.brand} />
        ))}
        <small>{p.brand}</small>
      </div>
      <div className="jh-tags">
        <span className={used(p) ? "jh-used" : ""}>{conditionName(p)}</span>
        {term && (
          <span>
            <ShieldCheck size={13} />
            {term} warranty
          </span>
        )}
      </div>
    </div>
  );
}
export function Details({ p }: { p: Product }) {
  const rows = Object.entries(attrs(p));
  return rows.length ? (
    <dl className="jh-spec">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  ) : null;
}
export function Reviews({
  product,
  rows,
  signed,
}: {
  product: string;
  rows: Review[];
  signed: boolean;
}) {
  const [busy, wait] = useState(false),
    [done, sent] = useState(false),
    [error, fail] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    wait(true);
    fail("");
    const data = new FormData(e.currentTarget);
    try {
      await api({
        action: "review",
        product,
        author: data.get("author"),
        rating: Number(data.get("rating")),
        body: data.get("body"),
      });
      sent(true);
    } catch (err: any) {
      fail(err.message);
    } finally {
      wait(false);
    }
  }
  return (
    <section id="reviews" className="jh-reviews panel">
      <div>
        <h2>Customer reviews</h2>
        {rows.length ? (
          <>
            <strong className="jh-score">
              <Star fill="currentColor" size={25} />{" "}
              {(rows.reduce((n, r) => n + r.rating, 0) / rows.length).toFixed(
                1,
              )}{" "}
              / 5 · {rows.length} verified
            </strong>
            {rows.map((r) => (
              <article className="jh-review" key={r.id}>
                <strong>
                  {r.author} · {r.rating}/5
                </strong>
                <div className="inline good">
                  <CheckCircle2 size={15} />
                  Verified purchase · {dateLabel(r.created)}
                </div>
                <p>{r.body}</p>
              </article>
            ))}
          </>
        ) : (
          <p>
            No reviews yet. Be the first to share how it performed in your
            setup.
          </p>
        )}
      </div>
      <div>
        <h3>Review this product</h3>
        <p>
          One review per buyer after delivery. Your display name and feedback
          will be public after moderation.
        </p>
        {done ? (
          <p role="status" className="good">
            Thank you. Your review is waiting for moderation.
          </p>
        ) : signed ? (
          <form onSubmit={submit} className="jh-stack">
            <label>
              Public name
              <input
                required
                name="author"
                minLength={2}
                maxLength={40}
                placeholder="Display name"
              />
            </label>
            <label>
              Rating
              <select required name="rating" defaultValue="">
                <option value="">Choose stars</option>
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {"★".repeat(n)} · {n}/5
                  </option>
                ))}
              </select>
            </label>
            <label>
              Your review
              <textarea
                required
                minLength={8}
                maxLength={1200}
                name="body"
                placeholder="Performance, condition and experience…"
              />
            </label>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="btn small" disabled={busy}>
              Submit review
            </button>
          </form>
        ) : (
          <a
            className="link"
            href={
              "/api/auth/signin?callbackUrl=" +
              encodeURIComponent("/product/" + product + "#reviews")
            }
          >
            Sign in to review →
          </a>
        )}
      </div>
    </section>
  );
}
export function Community({
  members,
  support,
}: {
  members: Member[];
  support: string;
}) {
  return (
    <section className="subpage">
      <div className="jh-community">
        <span>JANGRAHUB / COMMUNITY</span>
        <h1>Brands & creators</h1>
        <p>
          Meet the teams and creators who bought gear from JangraHub and chose
          to share their profiles.
        </p>
      </div>
      {["Brand", "Creator"].map((kind) => (
        <section key={kind}>
          <h2>{kind}s</h2>
          <div className="jh-people">
            {members
              .filter((m) => m.kind === kind)
              .map((m) => (
                <article key={m.id} className="panel">
                  <b>{m.name}</b>
                  <span className="inline good">
                    <CheckCircle2 size={17} />
                    Verified purchase
                  </span>
                  {m.link && (
                    <a
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="link"
                      href={m.link}
                    >
                      Visit profile ↗
                    </a>
                  )}
                </article>
              ))}
            {!members.some((m) => m.kind === kind) && (
              <p>No {kind.toLowerCase()} profiles published yet.</p>
            )}
          </div>
        </section>
      ))}
      {support && (
        <a
          className="link"
          href={"mailto:" + support + "?subject=JangraHub%20community"}
        >
          Bought gear here? Request a profile →
        </a>
      )}
    </section>
  );
}
export function Policy() {
  return (
    <div className="jh-policy">
      <p>
        <strong>At delivery or within 48 hours</strong> · Check the item and
        report any issue to support with your order ID to request a return.
        Include photos or a short video if available.
      </p>
      <p>
        <strong>After 48 hours through day 5</strong> · For faults first
        reported in this period, our standard policy offers replacement only,
        subject to inspection. Contact support if a replacement is unavailable.
      </p>
      <p>
        <strong>After day 5</strong> · Contact us for the warranty listed on
        your order. These windows do not limit statutory rights or remedies,
        including for defective, incorrect, counterfeit, misdescribed or late
        deliveries.
      </p>
    </div>
  );
}
export function GpuGuide({ pre }: { pre: boolean }) {
  return (
    <section className="jh-guide">
      <h2>
        {pre
          ? "Buying a used graphics card in India"
          : "Choosing a new graphics card"}
      </h2>
      <div>
        <article>
          <h3>01 / Match your games</h3>
          <p>
            Compare the exact GPU model and VRAM at your monitor’s resolution.
            For 1080p esports, look at frame rates on competitive settings. For
            1440p games, check texture memory needs and frame times.
          </p>
        </article>
        <article>
          <h3>02 / Measure your case</h3>
          <p>
            Measure from the rear bracket to the nearest front fan or radiator.
            Compare the card length, slot width and cable clearance. Check the
            recommended PSU wattage and connectors before ordering.
          </p>
        </article>
        <article>
          <h3>03 / {pre ? "Check the actual card" : "Compare coverage"}</h3>
          <p>
            {pre
              ? "Look for close-up photos, repair history, fan condition, peak temperature and the stress test used. Ask for missing test details before you buy. Each pre-owned GPU has a 2 or 3 month warranty."
              : "Check cooler size, display ports and the warranty on the exact model. New GPUs carry 1 to 3 years of coverage. Save your invoice and contact support if an issue appears."}
          </p>
        </article>
      </div>
      <a className="link" href="/help">
        Delivery checks, returns & replacements →
      </a>
    </section>
  );
}
