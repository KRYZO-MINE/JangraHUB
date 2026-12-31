import { catalog } from "../../lib/db";
import { categories } from "../../lib/catalog";
import { base } from "../storefront";
export const dynamic = "force-dynamic";
export async function GET() {
  const url = await base(),
    products = await catalog();
  const links = [
    "/",
    "/shop",
    "/deals",
    "/help",
    "/community",
    "/pre-owned-gpu",
    "/new-gpu",
    ...categories
      .filter((c) => products.some((p) => p.category === c.id))
      .map((c) => "/category/" + c.id),
    ...new Set(
      products.map(
        (p) =>
          "/" +
          (p.condition === "pre-owned" ? "pre-owned" : "new") +
          "/" +
          p.category,
      ),
    ),
    ...products.map((p) => "/product/" + p.id),
  ];
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      links.map((p) => "<url><loc>" + url + p + "</loc></url>").join("") +
      "</urlset>",
    { headers: { "content-type": "application/xml; charset=utf-8" } },
  );
}
