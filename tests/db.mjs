import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
export const conn = new DatabaseSync(":memory:");
for (const m of readdirSync("drizzle")
  .filter((s) => s.endsWith(".sql"))
  .sort())
  conn.exec(readFileSync("drizzle/" + m, "utf8"));
class Query {
  constructor(sql) {
    this.sql = sql;
    this.args = [];
  }
  bind(...args) {
    this.args = args;
    return this;
  }
  first(key) {
    const row = conn.prepare(this.sql).get(...this.args);
    return key ? row?.[key] : row;
  }
  all() {
    return { results: conn.prepare(this.sql).all(...this.args) };
  }
  run() {
    return { meta: conn.prepare(this.sql).run(...this.args) };
  }
}
export const d = {
  prepare: (sql) => new Query(sql),
  batch: (arr) => {
    conn.exec("BEGIN IMMEDIATE");
    try {
      const rows = arr.map((q) => q.run());
      conn.exec("COMMIT");
      return rows;
    } catch (e) {
      conn.exec("ROLLBACK");
      throw e;
    }
  },
};
