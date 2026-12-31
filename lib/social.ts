import { db } from "./db";
export type Review = {
  id: string;
  product: string;
  author: string;
  rating: number;
  body: string;
  created: number;
  state: string;
};
export type Member = {
  id: string;
  kind: "Brand" | "Creator";
  name: string;
  link: string;
};
export async function reviews(product?: string) {
  const q = db().prepare(
    "SELECT id,product,author,rating,body,created,state FROM reviews " +
      (product ? "WHERE product=? AND state='published' " : "") +
      "ORDER BY created DESC",
  );
  return (await (product ? q.bind(product) : q).all<Review>()).results.map(
    (row) => ({ ...row }),
  );
}
export async function members() {
  return (
    await db()
      .prepare("SELECT id,kind,name,link FROM community ORDER BY created DESC")
      .all<Member>()
  ).results.map((row) => ({ ...row }));
}
