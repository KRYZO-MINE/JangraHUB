export const categories = [
  {
    id: "pc-components",
    name: "PC Components",
    img: "gpu",
    desc: "Build or upgrade your gaming PC with graphics cards, Ryzen processors, RGB RAM and NVMe SSDs.",
  },
  {
    id: "gaming-gear",
    name: "Gaming Gear",
    img: "headset",
    desc: "Shop gaming headsets, wireless PS5 and Xbox controllers, precision mice and high refresh rate monitors.",
  },
  {
    id: "smartphones",
    name: "Smartphones",
    img: "iphone",
    desc: "Explore 5G mobile phones from Apple, Samsung and OnePlus. Compare storage, display size and price in India.",
  },
  {
    id: "tablets",
    name: "Tablets",
    img: "ipad",
    desc: "Find an Apple iPad or Samsung Galaxy Tab for drawing, studying, streaming and mobile games.",
  },
  {
    id: "accessories",
    name: "Accessories",
    img: "keyboard",
    desc: "Complete your desk setup with mechanical keyboards, RGB peripherals and USB-C accessories.",
  },
  {
    id: "audio",
    name: "Audio",
    img: "airpods",
    desc: "Shop true wireless earbuds and portable Bluetooth speakers for calls, music and travel.",
  },
];
export const category = (id: string) => categories.find((c) => c.id === id);
export type Product = {
  id: string;
  name: string;
  brand: string;
  category: string;
  image: string;
  description: string;
  specs: string;
  price: number;
  mrp: number;
  stock: number;
  active: number;
  revision: number;
};
export const money = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
export const discount = (p: Product) =>
  Math.round(((p.mrp - p.price) * 100) / p.mrp);
export const imagePath = (name: string) => "/images/" + name + ".webp";
export const statuses = [
  "Placed",
  "Confirmed",
  "Shipped",
  "Delivered",
  "Cancelled",
];
export type Item = {
  id: string;
  name: string;
  image: string;
  qty: number;
  price: number;
};
export type Order = {
  gateway: string;
  paymentRef: string;
  paymode: string;
  id: string;
  customer: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pin: string;
  lines: Item[];
  total: number;
  created: number;
  status: string;
  tracking: string;
};
export type User = { name: string; email: string; admin: boolean };
export type Settings = {
  live: boolean;
  support: string;
  shipping: string;
  returns: string;
};
export const defaults: Settings = {
  live: false,
  support: "",
  shipping:
    "Delivery is subject to confirmation for your PIN code. There is no additional shipping charge.",
  returns:
    "For a return or replacement request, contact the store with your order number and product details.",
};
export const dateLabel = (n: number) =>
  new Date(n).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
export function match(p: Product, s: string) {
  const keywords = [
    p.name,
    p.brand,
    p.specs,
    p.description,
    category(p.category)?.name,
    p.category,
  ]
    .join(" ")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  return s
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((x) => keywords.includes(x.replace(/[^a-z0-9]/g, "")));
}
export const slug = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
export const siteName = "JangraHub";
export const origin = "https://shop.kryzo.space";
