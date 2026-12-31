import {
  auth,
  db,
  catalog,
  settings,
  orderList,
  analysis,
  brandLogos,
} from "../../../lib/db";
import { env } from "../../../lib/runtime";
import { category, slug, statuses } from "../../../lib/catalog";
import {
  begin,
  pending,
  paymentMethods,
  verify,
} from "../../../lib/payment-store";
import { quote } from "../../../lib/promo";
import {
  parts,
  fieldsFor,
  conditionName,
  warrantyLabel,
  partners,
} from "../../../lib/parts";
import { book, courierMode } from "../../../lib/delhivery";
import { reviews, members } from "../../../lib/social";
import { z } from "zod";
export const dynamic = "force-dynamic";
function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
const fail = (error: string, status = 400) => reply({ error }, status);
const no = () => fail("Sign in with the authorised account.", 403);
const str = (n: number, m = 1) => z.string().trim().min(m).max(n);
const id = str(110).regex(/^[a-z0-9-]+$/);
const amount = z.number().int().min(1).max(9999999);
const item = z
  .object({
    name: str(120, 2),
    brand: str(45),
    part: id,
    condition: z.enum(["new", "pre-owned"]),
    warranty: z.number().int().min(0).max(120),
    attributes: str(5500)
      .transform((s, ctx) => {
        try {
          return JSON.parse(s);
        } catch {
          ctx.addIssue({ code: "custom", message: "Invalid details" });
          return z.NEVER;
        }
      })
      .pipe(z.record(str(65), str(160, 0))),
    category: str(30).refine((x) => !!category(x)),
    image: str(170).regex(/^\/(images|media)\/[a-z0-9.-]+$/),
    description: str(2500, 8),
    specs: str(450),
    price: amount,
    mrp: amount,
    stock: z.number().int().min(0).max(1000000),
    active: z.number().int().min(0).max(1),
    revision: z.number().int(),
  })
  .refine((x) => x.mrp >= x.price);
const checkout = z.object({
  coupon: str(15, 0).default(""),
  requestId: z.string().uuid(),
  gateway: z.enum(["cod", "razorpay", "cashfree"]).default("cod"),
  customer: str(75, 2),
  address: str(240, 8),
  city: str(70, 2),
  state: str(70, 2),
  pin: z.string().regex(/^[1-9]\d{5}$/),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  items: z
    .array(
      z.object({ id, qty: z.number().int().min(1).max(10), price: amount }),
    )
    .min(1)
    .max(40),
  session: str(64),
});
const event = z.object({
  session: z.string().uuid(),
  kind: z.enum(["visit", "product", "search", "cart", "checkout", "wishlist"]),
  detail: str(120, 0),
  device: z.enum(["Mobile", "Desktop", "Tablet"]),
  source: str(90),
});
export async function GET(req: Request) {
  const u = await auth();
  if (!u) return no();
  const params = new URL(req.url).searchParams;
  if (params.get("view") === "payments")
    return reply(paymentMethods((await settings()).live, u.admin));
  if (params.get("view") === "orders")
    return reply({
      orders: await orderList(u.uid),
      pending: await pending(u.uid),
    });
  if (!u.admin) return no();
  const days = [7, 30, 90].includes(Number(params.get("days")))
    ? Number(params.get("days"))
    : 30;
  const [orders, products, stats, config] = await Promise.all([
    orderList(),
    catalog(true),
    analysis(days),
    settings(),
  ]);
  return reply({
    orders,
    products,
    stats,
    config,
    brandLogos: await brandLogos(),
    reviews: await reviews(),
    members: await members(),
    courier: courierMode(),
    pending: await pending(null),
    methods: paymentMethods(config.live, true),
  });
}
export async function POST(req: Request) {
  if (
    req.headers.get("sec-fetch-site") === "cross-site" ||
    req.headers.get("x-jangrahub") !== "1"
  )
    return no();
  const u = await auth(),
    d = db();
  try {
    if (new URL(req.url).searchParams.has("upload")) {
      if (!u?.admin) return no();
      const type = req.headers.get("content-type") || "";
      const ext = (
        {
          "image/png": "png",
          "image/jpeg": "jpg",
          "image/webp": "webp",
        } as Record<string, string>
      )[type];
      if (!ext || Number(req.headers.get("content-length")) > 4000000)
        return fail("Use a JPG, PNG or WebP up to 4 MB.");
      const buf = await req.arrayBuffer();
      if (buf.byteLength > 4000000 || !buf.byteLength)
        return fail("Choose an image up to 4 MB.");
      const key = crypto.randomUUID() + "." + ext;
      await env.BUCKET.put(key, buf, { httpMetadata: { contentType: type } });
      return reply({ image: "/media/" + key });
    }
    if (
      !req.headers.get("content-type")?.includes("application/json") ||
      Number(req.headers.get("content-length")) > 30000
    )
      return fail("Invalid request.");
    const body = (await req.json()) as any;
    if (body.action === "event") {
      const e = event.parse(body);
      await d
        .prepare("INSERT INTO events VALUES(?,?,?,?,?,?)")
        .bind(
          Date.now(),
          e.session,
          e.kind,
          e.detail.toLowerCase(),
          e.device,
          e.source,
        )
        .run();
      return reply({ ok: true });
    }
    if (!u) return no();
    if (body.action === "review") {
      const r = z
        .object({
          product: id,
          rating: z.number().int().min(1).max(5),
          body: str(1200, 8),
          author: str(40, 2),
        })
        .parse(body);
      const saved = await d
        .prepare(
          "INSERT OR IGNORE INTO reviews(id,product,owner,author,rating,body,created) SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM orders o,json_each(o.lines) l WHERE o.owner=? AND o.status='Delivered' AND json_extract(l.value,'$.id')=? AND ((o.gateway='cod' AND o.paymode='') OR o.paymode='live')) AND EXISTS(SELECT 1 FROM products WHERE id=? AND active=1)",
        )
        .bind(
          crypto.randomUUID(),
          r.product,
          u.uid,
          r.author,
          r.rating,
          r.body,
          Date.now(),
          u.uid,
          r.product,
          r.product,
        )
        .run();
      if (!saved.meta.changes)
        return fail(
          "One review per product is allowed after delivery to your account.",
          409,
        );
      return reply({ ok: true });
    }
    if (body.action === "verify") {
      const id = str(30).parse(body.id);
      try {
        return reply(await verify(id, u.admin ? null : u.uid, body.proof));
      } catch {
        return fail(
          "Payment could not be verified. Check My orders before paying again.",
          409,
        );
      }
    }
    if (body.action === "order") {
      const form = checkout.parse(body);
      const { live, campaign } = await settings();
      const available = paymentMethods(live, u.admin);
      if (!live && !u.admin)
        return fail("The store is in preview. Orders are paused.", 403);
      const prior = await d
        .prepare(
          "SELECT id, gateway,status FROM orders WHERE owner=? AND requestId=?",
        )
        .bind(u.uid, form.requestId)
        .first<{ id: string; gateway: string; status: string }>();
      if (prior)
        return prior.gateway !== form.gateway
          ? fail("Please review your existing order.", 409)
          : reply({
              id: prior.id,
              paid: prior.gateway !== "cod",
              state: prior.status,
            });
      if (form.gateway !== "cod" && !available[form.gateway])
        return fail(
          "Online payments are unavailable. Choose cash on delivery.",
          409,
        );
      if (
        form.gateway === "cod" &&
        (await d
          .prepare("SELECT id FROM payment_sessions WHERE requestId=?")
          .bind(form.requestId)
          .first())
      )
        return fail("This checkout was already started.", 409);
      const products = await catalog(),
        lines: import("../../../lib/catalog").Item[] = [];
      for (const x of form.items) {
        const p = products.find((v) => v.id === x.id);
        if (
          !p ||
          p.price !== x.price ||
          p.stock < x.qty ||
          lines.some((v) => v.id === x.id)
        )
          return fail(
            "Stock or pricing has changed. Refresh your cart and try again.",
            409,
          );
        lines.push({
          id: p.id,
          price: p.price,
          name: p.brand + " " + p.name,
          condition: conditionName(p),
          warranty: warrantyLabel(p),
          qty: x.qty,
          image: p.image,
        });
      }
      const order =
          "JH-" +
          crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase(),
        now = Date.now();
      const subtotal = lines.reduce((s, x) => s + x.qty * x.price, 0);
      if (form.coupon && (!campaign || form.coupon !== "2027"))
        return fail(
          "This coupon is unavailable. Remove it and try again.",
          409,
        );
      const { coupon, savings, total } = quote(subtotal, form.coupon, campaign);
      if (form.gateway !== "cod") {
        const { customer, address, city, state, pin, phone, session } = form;
        try {
          return reply(
            await begin({
              id: order,
              owner: u.uid,
              gateway: form.gateway,
              requestId: form.requestId,
              mode: available.mode,
              created: now,
              amount: total,
              provider: null,
              token: null,
              state: "Pending",
              payload: JSON.stringify({
                customer,
                address,
                city,
                state,
                pin,
                phone,
                session,
                coupon,
                savings,
                lines,
                email: u.email,
              }),
            }),
          );
        } catch {
          return fail(
            "Could not start payment. Check your orders or choose another method.",
            502,
          );
        }
      }
      // A failed stock or price check violates the stock constraint and rolls back the entire batch.
      await d.batch([
        ...lines.map((x) =>
          d
            .prepare(
              "UPDATE products SET stock=CASE WHEN active=1 AND price=? THEN stock-? ELSE -1 END, revision=revision+1 WHERE id=?",
            )
            .bind(x.price, x.qty, x.id),
        ),
        d
          .prepare(
            "INSERT INTO orders(id,owner,customer,email,phone,address,city,state,pin,lines,total,created,requestId,coupon,savings,paymode) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
          )
          .bind(
            order,
            u.uid,
            form.customer,
            u.email,
            form.phone,
            form.address,
            form.city,
            form.state,
            form.pin,
            JSON.stringify(lines),
            total,
            now,
            form.requestId,
            coupon,
            savings,
            available.mode,
          ),
        d
          .prepare("INSERT INTO events VALUES(?,?,'purchase',?,'','')")
          .bind(now, form.session, order),
      ]);
      return reply({ id: order });
    }
    if (body.action === "status") {
      const code = str(30).parse(body.id),
        status = z
          .enum(["Confirmed", "Shipped", "Delivered", "Cancelled"])
          .parse(body.status);
      const order = await d
        .prepare(
          "SELECT status,owner,lines,tracking FROM orders WHERE id=? AND shippingLock=0",
        )
        .bind(code)
        .first<{
          status: string;
          owner: string;
          lines: string;
          tracking: string;
        }>();
      if (
        !order ||
        (!u.admin && (order.owner !== u.uid || status !== "Cancelled"))
      )
        return no();
      if (
        ["Cancelled", "Delivered", "Payment review"].includes(order.status) ||
        (status === "Cancelled"
          ? !u.admin && order.status === "Shipped"
          : statuses.indexOf(status) !== statuses.indexOf(order.status) + 1)
      )
        return fail("This order status has changed. Refresh the list.", 409);
      const updates =
        status === "Cancelled"
          ? JSON.parse(order.lines).map((x: any) =>
              d
                .prepare(
                  "UPDATE products SET stock=stock+?,revision=revision+1 WHERE id=? AND EXISTS(SELECT 1 FROM orders WHERE id=? AND status=? AND shippingLock=0)",
                )
                .bind(x.qty, x.id, code, order.status),
            )
          : [];
      const tracking =
        status === "Shipped"
          ? str(150, 0).parse(body.tracking || "")
          : order.tracking;
      const result = await d.batch([
        ...updates,
        d
          .prepare(
            "UPDATE orders SET status=?,tracking=? WHERE id=? AND status=? AND shippingLock=0",
          )
          .bind(status, tracking, code, order.status),
      ]);
      if (!result[result.length - 1].meta.changes)
        return fail("Order already updated.", 409);
      return reply({ ok: true });
    }
    if (!u.admin) return no();
    if (body.action === "brandLogo") {
      const brand = str(45).parse(body.brand);
      const image = z
        .string()
        .regex(/^\/media\/[a-f0-9-]+\.(png|webp|jpg)$/)
        .or(z.literal(""))
        .parse(body.image);
      if (image)
        await d
          .prepare(
            "INSERT INTO brand_logos(brand,image) VALUES (?,?) ON CONFLICT(brand) DO UPDATE SET image=excluded.image",
          )
          .bind(brand, image)
          .run();
      else
        await d
          .prepare("DELETE FROM brand_logos WHERE brand=?")
          .bind(brand)
          .run();
      return reply({ ok: true });
    }
    if (body.action === "moderate") {
      const change = await d
        .prepare("UPDATE reviews SET state=? WHERE id=?")
        .bind(
          z.enum(["published", "hidden"]).parse(body.state),
          id.parse(body.id),
        )
        .run();
      return change.meta.changes
        ? reply({ ok: true })
        : fail("Review not found", 404);
    }
    if (body.action === "feature") {
      const r = z
        .object({
          orderId: str(30),
          name: str(80, 2),
          kind: z.enum(["Brand", "Creator"]),
          consent: z.literal(true),
          link: str(260, 0)
            .url()
            .refine(
              (s) =>
                /^https:\/\//i.test(s) &&
                !new URL(s).username &&
                !new URL(s).password,
            )
            .or(z.literal("")),
        })
        .parse(body);
      const saved = await d
        .prepare(
          "INSERT OR IGNORE INTO community(id,orderId,kind,name,link,created,consentBy) SELECT ?,id,?,?,?,?,? FROM orders WHERE id=? AND status='Delivered' AND ((gateway='cod' AND paymode='') OR paymode='live')",
        )
        .bind(
          crypto.randomUUID(),
          r.kind,
          r.name,
          r.link,
          Date.now(),
          u.uid,
          r.orderId,
        )
        .run();
      return saved.meta.changes
        ? reply({ ok: true })
        : fail(
            "Choose a delivered purchase that has not already been featured.",
            409,
          );
    }
    if (body.action === "unfeature") {
      await d
        .prepare("DELETE FROM community WHERE id=?")
        .bind(id.parse(body.id))
        .run();
      return reply({ ok: true });
    }
    if (body.action === "reconcile") {
      const r = z
        .object({
          id: str(30),
          checked: z.literal(true),
          awb: z.string().regex(/^(?:\d{6,24})?$/),
        })
        .parse(body);
      const saved = await d
        .prepare(
          "UPDATE orders SET shippingLock=0, tracking=?,status=? WHERE id=? AND shippingLock>0 AND shippingLock<unixepoch()-60 AND status='Confirmed' AND tracking=''",
        )
        .bind(r.awb, r.awb ? "Shipped" : "Confirmed", r.id)
        .run();
      return saved.meta.changes
        ? reply({ ok: true })
        : fail("Refresh this order.", 409);
    }
    if (body.action === "ship") {
      const dim = z.number().positive().max(500);
      const box = z
        .object({
          id: str(30),
          weight: z.number().int().positive().max(50000),
          length: dim,
          height: dim,
          width: dim,
          mode: z.enum(["live", "test"]),
          confirmed: z.literal(true),
        })
        .parse(body);
      const mode = courierMode();
      if (
        mode === "manual" ||
        mode !== box.mode ||
        (mode === "live") !== (await settings()).live
      )
        return fail(
          "Use test shipping in preview and live shipping for customer orders. Check Settings.",
        );
      const order = await d
        .prepare(
          "SELECT * FROM orders WHERE id=? AND status='Confirmed' AND tracking='' AND shippingLock=0",
        )
        .bind(box.id)
        .first<
          Omit<import("../../../lib/catalog").Order, "lines"> & {
            lines: string;
          }
        >();
      if (!order || (order.paymode && order.paymode !== mode))
        return fail(
          "Check order status and payment mode before shipping.",
          409,
        );
      const lock = await d
        .prepare(
          "UPDATE orders SET shippingLock=unixepoch() WHERE id=? AND status='Confirmed' AND tracking='' AND shippingLock=0",
        )
        .bind(box.id)
        .run();
      if (!lock.meta.changes) return fail("Shipment already in progress.", 409);
      try {
        const awb = await book(
          { ...order, lines: JSON.parse(order.lines) },
          box,
          mode,
        );
        const saved = await d
          .prepare(
            "UPDATE orders SET status='Shipped',tracking=?,shippingLock=0 WHERE id=? AND status='Confirmed' AND shippingLock>0",
          )
          .bind(mode === "test" ? "TEST " + awb : awb, box.id)
          .run();
        if (!saved.meta.changes) throw Error();
        return reply({ ok: true });
      } catch {
        return fail(
          "AWB unconfirmed. Refresh and check Delhivery One for this order ID before reconciling. Do not rebook yet.",
          502,
        );
      }
    }
    if (body.action === "save") {
      const p = item.parse(body.product);
      const t = parts.find((t) => t.dept === p.category && t.id === p.part);
      if (!t) return fail("Choose a matching product type.");
      const isUsed = p.condition === "pre-owned";
      const keys = fieldsFor(t, p.brand, p.attributes, isUsed);
      if (Object.keys(p.attributes).some((k) => !Object.hasOwn(keys, k)))
        return fail("Check your product specifications.");
      if (
        p.part === "gpu" &&
        (!(isUsed ? [2, 3] : [12, 24, 36]).includes(p.warranty) ||
          !Object.hasOwn(partners, p.attributes.Chipset))
      )
        return fail("Choose a GPU chipset and valid warranty.");
      if (
        p.part === "cpu" &&
        (!t.brands.includes(p.brand) ||
          !p.attributes.Generation ||
          !p.attributes.Family ||
          !p.attributes.Suffix)
      )
        return fail(
          "Select the CPU manufacturer, generation, family and suffix.",
        );
      const values = [
        p.name,
        p.brand,
        p.category,
        p.image,
        p.description,
        p.specs,
        p.price,
        p.mrp,
        p.stock,
        p.active,
        p.part,
        p.condition,
        p.warranty,
        JSON.stringify(p.attributes),
      ];
      if (body.product.id) {
        const out = await d
          .prepare(
            "UPDATE products SET name=?,brand=?,category=?,image=?,description=?,specs=?,price=?,mrp=?,stock=?,active=?,part=?,condition=?,warranty=?,attributes=?,revision=revision+1 WHERE id=? AND revision=?",
          )
          .bind(...values, id.parse(body.product.id), p.revision)
          .run();
        if (!out.meta.changes)
          return fail("Inventory changed. Refresh before editing.", 409);
      } else {
        const key =
          slug(p.brand + " " + p.name) + "-" + crypto.randomUUID().slice(0, 6);
        await d
          .prepare(
            "INSERT INTO products(name,brand,category,image,description,specs,price,mrp,stock,active,part,condition,warranty,attributes,id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
          )
          .bind(...values, key)
          .run();
      }
      return reply({ ok: true });
    }
    if (body.action === "settings") {
      const config = z
        .object({
          live: z.boolean(),
          campaign: z.boolean().default(true),
          support: z.string().trim().max(160).email().or(z.literal("")),
          shipping: str(1500, 8),
          returns: str(1500, 8),
        })
        .parse(body.config);
      if (config.live && !config.support)
        return fail("Please add a customer support email first.");
      await d
        .prepare("INSERT OR REPLACE INTO settings VALUES (1,?)")
        .bind(JSON.stringify(config))
        .run();
      return reply({ ok: true });
    }
    return fail("Unknown action.");
  } catch (e) {
    if (e instanceof z.ZodError)
      return fail("Check the details for " + e.issues[0].path.join(".") + ".");
    return fail(
      "This change could not be saved. Refresh and check the latest details.",
      409,
    );
  }
}
