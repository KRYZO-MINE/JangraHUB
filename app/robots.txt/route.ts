import { base } from "../storefront";
import { settings } from "../../lib/db";
export const dynamic = "force-dynamic";
export async function GET() {
  const enabled = (await settings()).live;
  const rules = enabled
    ? "Allow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /checkout\nDisallow: /orders\nDisallow: /wishlist\nDisallow: /search"
    : "Disallow: /";
  return new Response(
    "User-agent: *\n" +
      rules +
      "\nSitemap: " +
      (await base()) +
      "/sitemap.xml\n",
    { headers: { "content-type": "text/plain; charset=utf-8" } },
  );
}
