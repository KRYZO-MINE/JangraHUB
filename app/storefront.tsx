import { collection } from "../lib/collections";
import { conditionName, used, warrantyLabel, gpu } from "../lib/parts";
import { reviews, members } from "../lib/social";
import { auth, catalog, settings } from "../lib/db";
import { origin, category, categories } from "../lib/catalog";
import { notFound } from "next/navigation";
import Shop from "./Shop";
import Admin from "./Admin";
import { headers } from "next/headers";
export async function base() {
  if (process.env.NEXTAUTH_URL) return new URL(process.env.NEXTAUTH_URL).origin;
  const h = await headers();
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
  "/": "JangraHub | Pre-Owned GPUs, PC Parts & Gaming Gear India",
  "/pre-owned-gpu":
    "Buy Pre-Owned GPUs & Used Graphics Cards in India | JangraHub",
  "/new-gpu": "Buy New Graphics Cards in India | JangraHub",
  "/community": "Brands & Creators Who Shop at JangraHub",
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
  const group = collection(section);
  const cat = category(
    product?.category ||
      (group.graphics
        ? "pc-components"
        : section === "category" || group.condition
          ? id
          : ""),
  );
  const list = products.filter(
    (p) => p.category === cat?.id && group.matches(p),
  );
  return { products, config, url, product, cat, group, list };
}
export async function meta(path: string) {
  const { config, url, product: p, cat, group, list } = await info(path);
  const title = p
    ? conditionName(p) +
      " " +
      p.brand +
      " " +
      p.name +
      " Price in India | JangraHub"
    : group.graphics
      ? titles[path]
      : cat
        ? "Buy " +
          (group.label ? group.label + " " : "") +
          cat.name +
          " Online in India | JangraHub"
        : titles[path] || "JangraHub";
  const description = p
    ? (
        conditionName(p) +
        " " +
        p.brand +
        " " +
        p.name +
        " · ₹" +
        p.price.toLocaleString("en-IN") +
        (warrantyLabel(p) ? " · " + warrantyLabel(p) + " warranty" : "") +
        ". " +
        p.description
      ).slice(0, 165)
    : group.graphics
      ? group.description
      : cat
        ? (
            (group.label ? group.label + " " + cat.name + " in India. " : "") +
            cat.desc
          ).slice(0, 165)
        : path === "/community"
          ? "Discover brands and creators who have purchased from JangraHub."
          : path === "/"
            ? "Shop pre-owned GPUs with 2–3 months of warranty, new graphics cards, gaming gear and PC components at JangraHub India. Compare specs and prices."
            : "Shop gaming accessories, PC parts, graphics cards, smartphones, tablets and audio at JangraHub. Compare prices in India and order with cash on delivery.";
  const index =
    config.live &&
    (!!p ||
      group.graphics ||
      (!!cat && list.length > 0) ||
      ["/", "/shop", "/deals", "/help", "/community"].includes(path));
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
      images: [
        url +
          (p?.image ||
            (group.pre || path === "/"
              ? "/images/preowned.webp"
              : "/images/hero.webp")),
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [
        url +
          (p?.image ||
            (group.pre || path === "/"
              ? "/images/preowned.webp"
              : "/images/hero.webp")),
      ],
    },
  };
}
export async function renderPage(path: string) {
  const u = await auth();
  const user = u ? { name: u.name, admin: u.admin, email: u.email } : null;
  if (path === "/admin") return <Admin user={user} />;
  const {
    products,
    config,
    url,
    product: p,
    cat,
    group,
    list,
  } = await info(path);
  if (!titles[path] && !p && !cat) return notFound();
  const feedback = p ? await reviews(p.id) : [];
  const profiles = path === "/community" ? await members() : [];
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
  if (path === "/")
    data.push({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "JangraHub",
      alternateName: "Jangra Hub",
      url,
    });
  if (p && config.live)
    data.push({
      "@context": "https://schema.org",
      "@type": "Product",
      name: conditionName(p) + " " + p.brand + " " + p.name,
      ...(feedback.length
        ? {
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: Number(
                (
                  feedback.reduce((n, row) => n + row.rating, 0) /
                  feedback.length
                ).toFixed(1),
              ),
              reviewCount: feedback.length,
            },
            review: feedback.slice(0, 5).map((r) => ({
              "@type": "Review",
              author: { "@type": "Person", name: r.author },
              reviewBody: r.body,
              datePublished: new Date(r.created).toISOString().slice(0, 10),
              reviewRating: { "@type": "Rating", ratingValue: r.rating },
            })),
          }
        : {}),
      image: [url + p.image],
      description: p.description,
      sku: p.id,
      brand: { "@type": "Brand", name: p.brand },
      offers: {
        "@type": "Offer",
        url: url + path,
        priceCurrency: "INR",
        itemCondition:
          "https://schema.org/" + (used(p) ? "UsedCondition" : "NewCondition"),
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
        ...(group.condition
          ? [
              [
                group.graphics ? group.title : group.label + " " + cat.name,
                path,
              ],
            ]
          : []),
        ...(p && gpu(p)
          ? [
              [
                conditionName(p) + " GPUs",
                used(p) ? "/pre-owned-gpu" : "/new-gpu",
              ],
            ]
          : []),
        ...(p ? [[p.name, path]] : []),
      ].map(([name, path], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item: url + path,
      })),
    });
  if (cat && !p && list.length)
    data.push({
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: group.graphics
        ? group.title
        : (group.label + " " + cat.name).trim(),
      itemListElement: list.map((p, i) => ({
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
      <Shop
        {...{
          path,
          products,
          user,
          config,
          reviews: feedback,
          members: profiles,
        }}
      />
    </>
  );
}
