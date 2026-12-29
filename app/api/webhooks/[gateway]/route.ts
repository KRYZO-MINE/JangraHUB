import { env } from "../../../../lib/runtime";
import { db } from "../../../../lib/db";
import { checkWebhook } from "../../../../lib/gateways";
import { verify } from "../../../../lib/payment-store";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const g = new URL(req.url).pathname.split("/").pop();
  if (g !== "cashfree" && g !== "razorpay")
    return new Response(null, { status: 404 });
  if (Number(req.headers.get("content-length")) > 250000)
    return new Response(null, { status: 413 });
  const body = await req.text();
  if (!checkWebhook(env, g, req.headers, body))
    return new Response(null, { status: 401 });
  try {
    const data = JSON.parse(body);
    const provider =
      g === "cashfree"
        ? data.data?.payment?.payment_status === "SUCCESS" &&
          data.data?.order?.order_id
        : ["order.paid", "payment.captured"].includes(data.event) &&
          (data.payload?.payment?.entity?.order_id ||
            data.payload?.order?.entity?.id);
    if (typeof provider !== "string") return Response.json({ ignored: true });
    const row = await db()
      .prepare(
        "SELECT id FROM payment_sessions WHERE gateway=? AND mode=? AND provider=?",
      )
      .bind(g, env.PAYMENT_MODE || "", provider)
      .first<{ id: string }>();
    if (!row) return Response.json({ ignored: true });
    const result = await verify(row.id, null);
    return Response.json(
      { ok: result.paid },
      { status: result.paid ? 200 : 503 },
    );
  } catch {
    return new Response(null, { status: 503 });
  }
}
