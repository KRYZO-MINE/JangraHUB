import { env } from "../../../lib/runtime";
export async function GET(req: Request) {
  const key = new URL(req.url).pathname.split("/").pop()!;
  if (!/^[a-f0-9-]+\.(png|webp|jpg)$/.test(key))
    return new Response(null, { status: 404 });
  const obj = await env.BUCKET.get(key);
  if (!obj) return new Response(null, { status: 404 });
  return new Response(obj.body as any, {
    headers: {
      "Content-Type":
        obj.httpMetadata?.contentType || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public,max-age=31536000,immutable",
    },
  });
}
