import { auth, catalog, settings } from "../lib/db";
import { origin, category, categories } from "../lib/catalog";
import { notFound } from "next/navigation";
import Shop from "./Shop";
import Admin from "./Admin";
import { headers } from "next/headers";
export async function base() {
  if(process.env.NEXTAUTH_URL)return new URL(process.env.NEXTAUTH_URL).origin;const h = await headers();
  const host = h.get("host") || "";
  if (/^[a-z0-9.-]+(:\d+)?$/i.test(host) && !host.includes("workers.dev"))
    return (
      (host.startsWith("localhost") || host.startsWith("127.")
        ? "http://"
        : "https://") + host
    );
  return origin;
}
const titles: Record<string, string> = {
  "/": "JangraHub | Buy PC Parts, Gaming Gear & Smartphones in India",
  "/shop": "All Electronics & Gaming Accessories | JangraHub",
  "/deals": "Deals on Gaming Gear & Electronics | JangraHub",
  "/admin": "Store Admin | JangraHub",
  "/orders": "My Orders | JangraHub",
  "/wishlist": "Wishlist | JangraHub",
  "/checkout": "Checkout | JangraHub",
  "/help": "Shipping, Returns & Support | JangraHub",
  "/privacy": "Privacy | JangraHub",
  "/search": "Search | JangraHub",
};
async function info(path: string) {
  const [products, config, url] = await Promise.all([
    catalog(),
    settings(),
    base(),
  ]);
  const [, section, id] = path.split("/");
  const product =
    section === "product" ? products.find((p) => p.id === id) : undefined;
  const cat = category(product?.category || (section === "category" ? id : ""));
  return { products, config, url, product, cat };
}
export async function meta(path: string) {
  const { config, url, product: p, cat } = await info(path);
  const title = p
    ? "Buy " + p.brand + " " + p.name + " Online in India | JangraHub"
    : cat
      ? "Buy " + cat.name + " Online in India | JangraHub"
      : titles[path] || "JangraHub";
  const description = p
    ? (p.brand + " " + p.name + " – " + p.description).slice(0, 165)
    : cat?.desc ||
      "Shop gaming accessories, PC parts, graphics cards, smartphones, tablets and audio at JangraHub. Compare prices in India and order with cash on delivery.";
  const index =
    config.live &&
    (!!p || !!cat || ["/", "/shop", "/deals", "/help"].includes(path));
  return {
    title,
    description,
    alternates: { canonical: url + path },
    robots: { index, follow: index },
    openGraph: {
      title,
      description,
      siteName: "JangraHub",
      url: url + path,
      type: "website",
      images: [url + (p?.image || "/images/hero.webp")],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [url + (p?.image || "/images/hero.webp")],
    },
  };
}
export async function renderPage(path: string) {
  const u = await auth();
  const user = u ? { name: u.name, admin: u.admin, email: u.email } : null;
  if (path === "/admin") return <Admin user={user} />;
  const { products, config, url, product: p, cat } = await info(path);
  if (!titles[path] && !p && !cat) return notFound();
  const data: any[] = [
    {
      "@context": "https://schema.org",
      "@type": "OnlineStore",
      name: "JangraHub",
      url,
      logo: url + "/favicon.svg",
      ...(config.support ? { email: config.support } : {}),
    },
  ];
  if (p && config.live)
    data.push({
      "@context": "https://schema.org",
      "@type": "Product",
      name: p.brand + " " + p.name,
      image: [url + p.image],
      description: p.description,
      sku: p.id,
      brand: { "@type": "Brand", name: p.brand },
      offers: {
        "@type": "Offer",
        url: url + path,
        priceCurrency: "INR",
        price: p.price,
        availability:
          "https://schema.org/" + (p.stock ? "InStock" : "OutOfStock"),
      },
    });
  if (cat)
    data.push({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        ["Home", "/"],
        [cat.name, "/category/" + cat.id],
        ...(p ? [[p.name, path]] : []),
      ].map(([name, path], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item: url + path,
      })),
    });
  if (cat && !p)
    data.push({
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: cat.name,
      itemListElement: products
        .filter((p) => p.category === cat.id)
        .map((p, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: p.name,
          url: url + "/product/" + p.id,
        })),
    });
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(data).replace(/</g, "\\u003c"),
        }}
      />
      <Shop {...{ path, products, user, config }} />
    </>
  );
}
