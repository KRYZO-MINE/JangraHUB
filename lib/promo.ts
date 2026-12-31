export const couponCode = "2027";
export function quote(subtotal: number, code: string, enabled: boolean) {
  const coupon = code.trim();
  if (coupon && (!enabled || coupon !== couponCode))
    throw Error("Coupon unavailable");
  const paise = Math.round(subtotal * 100);
  const savings = coupon ? Math.round((paise * 8) / 100) : 0;
  return { coupon, savings: savings / 100, total: (paise - savings) / 100 };
}
