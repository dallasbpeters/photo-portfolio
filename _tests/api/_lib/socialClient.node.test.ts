import { expect, it } from "vitest";
import { clientSocial } from "../../../api/_lib/socialClient";

/** A stand-in for the database: every query answers `rows`. */
const fakeSql = (rows: unknown[]) => {
  const queries: string[] = [];
  const sql = (strings: TemplateStringsArray) => {
    queries.push(strings.join("?"));
    return Promise.resolve(rows);
  };
  return { queries, sql: sql as never };
};

const TOKEN = "abcdefghijklmnop1234";

it("refuses a malformed token without asking the database", async () => {
  const { queries, sql } = fakeSql([]);
  const out = await clientSocial(sql, "short", { action: "kit" }, "");
  expect(out.status).toBe(404);
  expect(queries).toHaveLength(0);
});

it("refuses a token no kit has", async () => {
  const { sql } = fakeSql([]);
  const out = await clientSocial(sql, TOKEN, { action: "kit" }, "");
  expect(out.status).toBe(404);
});

it("keeps the owner's actions from the client", async () => {
  const outs = await Promise.all(
    ["socialDisconnect", "socialNewLink", "remove"].map((action) =>
      clientSocial(fakeSql([{ kit_id: "k1" }]).sql, TOKEN, { action }, "")
    )
  );
  expect(outs.map((o) => o.status)).toEqual([400, 400, 400]);
});
