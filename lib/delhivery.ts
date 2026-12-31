import type { Order } from "./catalog";
export type Parcel = {
  weight: number;
  length: number;
  width: number;
  height: number;
};
export function courierMode() {
  const mode = process.env.DELHIVERY_MODE;
  if (
    !process.env.DELHIVERY_TOKEN?.trim() ||
    !process.env.DELHIVERY_PICKUP_NAME?.trim() ||
    !["live", "test"].includes(mode || "")
  )
    return "manual";
  if (
    mode === "live" &&
    process.env.VERCEL_ENV &&
    process.env.VERCEL_ENV !== "production"
  )
    return "manual";
  return mode === "live" ? "live" : "test";
}
export async function book(o: Order, box: Parcel, mode: "live" | "test") {
  const base =
    mode === "live"
      ? "https://track.delhivery.com"
      : "https://staging-express.delhivery.com";
  const cod = o.gateway === "cod";
  const payload = {
    pickup_location: { name: process.env.DELHIVERY_PICKUP_NAME!.trim() },
    shipments: [
      {
        order: o.id,
        name: o.customer,
        phone: o.phone,
        add: o.address,
        city: o.city,
        state: o.state,
        pin: o.pin,
        country: "India",
        payment_mode: cod ? "COD" : "Prepaid",
        cod_amount: cod ? o.total : 0,
        total_amount: o.total,
        shipping_mode: "Surface",
        weight: box.weight,
        shipment_length: box.length,
        shipment_width: box.width,
        shipment_height: box.height,
        quantity: o.lines.reduce((sum, x) => sum + x.qty, 0),
        products_desc: o.lines
          .map((x) => x.name)
          .join(", ")
          .slice(0, 220),
        waybill: "",
      },
    ],
  };
  const response = await fetch(base + "/api/cmu/create.json", {
    method: "POST",
    cache: "no-store",
    headers: {
      Authorization: "Token " + process.env.DELHIVERY_TOKEN!.trim(),
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      format: "json",
      data: JSON.stringify(payload),
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error("Courier unavailable");
  const data = await response.json(),
    parcel = data.packages?.[0],
    awb = String(parcel?.waybill || "");
  if (
    data.success !== true ||
    !/^\d{6,24}$/.test(awb) ||
    /fail|error/i.test(parcel.status || "") ||
    (parcel.refnum && String(parcel.refnum) !== o.id)
  )
    throw Error("Check the courier dashboard");
  return awb;
}
