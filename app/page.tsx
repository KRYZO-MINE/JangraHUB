import { meta, renderPage } from "./storefront";
export const dynamic = "force-dynamic";
export async function generateMetadata() {
  return meta("/");
}
export default async function Page() {
  return renderPage("/");
}
