"use client";
import { type Order, type Product, dateLabel } from "../lib/catalog";
import type { Review, Member } from "../lib/social";
import { useState } from "react";
import { parts } from "../lib/parts";
import { api } from "./api-client";
type Actions = {
  send: (body: any, notice: string) => Promise<void>;
  busy: boolean;
};
export function CommunityAdmin({
  data,
  send,
  busy,
}: Actions & {
  data: {
    reviews: Review[];
    members: Member[];
    products: Product[];
    orders: Order[];
  };
}) {
  return (
    <div className="jh-stack">
      <section className="panel">
        <h2>Product reviews</h2>
        <p>
          Publish genuine feedback at every rating. Hide spam, personal details
          or abusive content.
        </p>
        {!data.reviews.length && <p>No reviews yet.</p>}
        {data.reviews.map((r) => (
          <article key={r.id} className="jh-review">
            <strong>
              {data.products.find((p) => p.id === r.product)?.name} · {r.rating}
              /5
            </strong>
            <p>
              {r.author} · {dateLabel(r.created)} · {r.state}
            </p>
            <p>{r.body}</p>
            <div className="admin-actions">
              {["published", "hidden"].map((state) => (
                <button
                  disabled={busy || r.state === state}
                  type="button"
                  className="link"
                  key={state}
                  onClick={() =>
                    send(
                      { action: "moderate", id: r.id, state },
                      "Review updated",
                    )
                  }
                >
                  {state === "published" ? "Publish" : "Hide"}
                </button>
              ))}
            </div>
          </article>
        ))}
      </section>
      <section className="panel">
        <h2>Brands & creators</h2>
        <a className="link" href="/community">
          View public page ↗
        </a>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            send(
              {
                action: "feature",
                ...Object.fromEntries(f),
                consent: f.has("consent"),
              },
              "Customer added",
            );
          }}
        >
          <div className="formgrid">
            <label>
              Delivered purchase
              <select name="orderId" required>
                <option value="">Select order</option>
                {data.orders
                  .filter(
                    (o) =>
                      o.status === "Delivered" &&
                      (o.paymode === "live" ||
                        (o.gateway === "cod" && !o.paymode)),
                  )
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.id} · {o.customer}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Customer type
              <select name="kind">
                <option>Brand</option>
                <option>Creator</option>
              </select>
            </label>
            <label>
              Public display name
              <input required name="name" minLength={2} maxLength={80} />
            </label>
            <label>
              Public link (optional)
              <input
                type="url"
                pattern="https://.+"
                name="link"
                maxLength={260}
                placeholder="https://"
              />
            </label>
            <label className="span inline">
              <input type="checkbox" required name="consent" />I verified this
              purchase and have permission to publish these details.
            </label>
          </div>
          <button disabled={busy} className="btn small">
            Publish profile
          </button>
        </form>
        {data.members.map((m) => (
          <div key={m.id} className="jh-review row">
            {m.kind} · {m.name}
            <button
              disabled={busy}
              className="link"
              onClick={() =>
                send({ action: "unfeature", id: m.id }, "Profile removed")
              }
            >
              Remove
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
export function Dispatch({
  o,
  mode,
  send,
  busy,
}: Actions & { o: Order; mode: string }) {
  if (o.status !== "Confirmed") return null;
  if (o.shippingLock)
    return (
      <form
        className="jh-dispatch"
        onSubmit={(e) => {
          e.preventDefault();
          send(
            {
              action: "reconcile",
              id: o.id,
              awb: new FormData(e.currentTarget).get("awb"),
              checked: true,
            },
            "Shipment record updated",
          );
        }}
      >
        <strong>Delhivery booking in progress or unconfirmed</strong>
        <p>
          Wait a minute and refresh. Check Delhivery One for {o.id}. Enter the
          existing AWB or leave blank only if no shipment was created.
        </p>
        <input
          placeholder="Existing AWB"
          aria-label="Existing AWB"
          pattern="[0-9]{6,24}"
          name="awb"
        />
        <label className="inline">
          <input required type="checkbox" />I checked Delhivery One for this
          order
        </label>
        <button className="btn small" disabled={busy}>
          Reconcile shipment
        </button>
      </form>
    );
  if (mode === "manual")
    return (
      <p>Delhivery · Enter the AWB manually when marking this order shipped.</p>
    );
  return (
    <details className="jh-dispatch">
      <summary>Create Delhivery shipment · {mode}</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          send(
            {
              action: "ship",
              mode,
              id: o.id,
              confirmed: true,
              ...Object.fromEntries(
                ["weight", "length", "width", "height"].map((k) => [
                  k,
                  Number(f.get(k)),
                ]),
              ),
            },
            "Delhivery AWB saved",
          );
        }}
      >
        <p>
          One parcel · Surface · {o.gateway === "cod" ? "COD" : "Prepaid"}.
          Arrange pickup and print the label in Delhivery One.
        </p>
        <div className="formgrid">
          {["weight", "length", "width", "height"].map((k) => (
            <label key={k}>
              {k} ({k === "weight" ? "g" : "cm"})
              <input
                type="number"
                required
                min={1}
                max={k === "weight" ? 50000 : 500}
                step={k === "weight" ? 1 : 0.1}
                name={k}
              />
            </label>
          ))}
        </div>
        <label className="inline">
          <input type="checkbox" required />
          Create a {mode} AWB and mark this order shipped.
        </label>
        <button className="btn small" disabled={busy}>
          Book shipment
        </button>
      </form>
    </details>
  );
}

export function BrandLibrary({
  library,
  send,
  busy,
}: Actions & { library: { brand: string; image: string }[] }) {
  const [uploading, wait] = useState(false),
    [error, fail] = useState("");
  return (
    <details className="jh-dispatch">
      <summary>Brand logos · {library.length} custom</summary>
      <p>
        Upload authorised artwork once. It appears on all matching products,
        including future listings. Use the same spelling as the Brand field.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const f = new FormData(form);
          const file = f.get("logo") as File;
          fail("");
          wait(true);
          try {
            if (!file?.size || file.size > 4000000)
              throw Error("Select a JPG, PNG or WebP up to 4 MB.");
            const { image } = await api(file, "?upload=1");
            await send(
              { action: "brandLogo", brand: f.get("brand"), image },
              "Brand logo saved",
            );
            form.reset();
          } catch (e: any) {
            fail(e.message);
          } finally {
            wait(false);
          }
        }}
      >
        <div className="formgrid">
          <label>
            Brand
            <input list="jh-brands" name="brand" maxLength={45} required />
            <datalist id="jh-brands">
              {[...new Set(parts.flatMap((t) => t.brands))].sort().map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
          </label>
          <label>
            Logo · JPG, PNG or WebP
            <input
              required
              type="file"
              name="logo"
              accept="image/jpeg,image/png,image/webp"
            />
          </label>
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="btn small" disabled={busy || uploading}>
          Save brand logo
        </button>
      </form>
      {library.map((b) => (
        <div className="row jh-review" key={b.brand}>
          <div className="jh-marks">
            <img src={b.image} alt={b.brand} />
            {b.brand}
          </div>
          <button
            className="link"
            type="button"
            disabled={busy || uploading}
            onClick={() =>
              send(
                { action: "brandLogo", brand: b.brand, image: "" },
                "Default branding restored",
              )
            }
          >
            Restore default
          </button>
        </div>
      ))}
    </details>
  );
}
