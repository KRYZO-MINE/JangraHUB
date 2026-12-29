import {
  auth,
  db,
  catalog,
  settings,
  orderList,
  analysis,
} from "../../../lib/db";
import { env } from "../../../lib/runtime";
import { category, slug, statuses } from "../../../lib/catalog";
import {
  begin,
  pending,
  paymentMethods,
  verify,
} from "../../../lib/payment-store";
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
      const live = (await settings()).live;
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
          qty: x.qty,
          image: p.image,
        });
      }
      const order =
          "JH-" +
          crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase(),
        now = Date.now();
      const total = lines.reduce((s, x) => s + x.qty * x.price, 0);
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
            "INSERT INTO orders(id,owner,customer,email,phone,address,city,state,pin,lines,total,created,requestId) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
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
        .prepare("SELECT status,owner,lines,tracking FROM orders WHERE id=?")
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
                  "UPDATE products SET stock=stock+?,revision=revision+1 WHERE id=? AND EXISTS(SELECT 1 FROM orders WHERE id=? AND status=?)",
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
            "UPDATE orders SET status=?,tracking=? WHERE id=? AND status=?",
          )
          .bind(status, tracking, code, order.status),
      ]);
      if (!result[result.length - 1].meta.changes)
        return fail("Order already updated.", 409);
      return reply({ ok: true });
    }
    if (!u.admin) return no();
    if (body.action === "save") {
      const p = item.parse(body.product);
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
      ];
      if (body.product.id) {
        const out = await d
          .prepare(
            "UPDATE products SET name=?,brand=?,category=?,image=?,description=?,specs=?,price=?,mrp=?,stock=?,active=?,revision=revision+1 WHERE id=? AND revision=?",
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
            "INSERT INTO products(name,brand,category,image,description,specs,price,mrp,stock,active,id) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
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
