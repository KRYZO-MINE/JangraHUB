import { renderPage, meta } from "../../storefront";
type Props = { params: Promise<{ id: string }> };
export const dynamic = "force-dynamic";
const path = async ({ params }: Props) => "/pre-owned/" + (await params).id;
export async function generateMetadata(props: Props) {
  return meta(await path(props));
}
export default async function Page(props: Props) {
  return renderPage(await path(props));
}
