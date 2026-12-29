import { renderPage, meta } from "../storefront";
type Props = { params: Promise<{ section: string }> };
export const dynamic = "force-dynamic";
const path = async ({ params }: Props) => "/" + (await params).section;
export async function generateMetadata(props: Props) {
  return meta(await path(props));
}
export default async function Page(props: Props) {
  return renderPage(await path(props));
}
