import { describe, expect, it, vi } from "vitest";
import { mayGenerate } from "../../../api/_lib/clientGenerate";

const KIT = "11111111-1111-4111-8111-111111111111";
const sqlWith = (rows: unknown[]) =>
  vi.fn(async () => rows) as unknown as Parameters<typeof mayGenerate>[0];

describe("mayGenerate", () => {
  it("lets the studio in without asking the database", async () => {
    const sql = sqlWith([]);
    expect(await mayGenerate(sql, { role: "admin", userId: "a" }, null)).toBe(
      true
    );
    expect(sql).not.toHaveBeenCalled();
  });

  it("keeps out anyone signed out, or with no brand named", async () => {
    const sql = sqlWith([{}]);
    expect(await mayGenerate(sql, null, KIT)).toBe(false);
    expect(await mayGenerate(sql, { role: "client", userId: "c" }, "x")).toBe(
      false
    );
    expect(sql).not.toHaveBeenCalled();
  });

  it("lets a client in only when they edit one of the brand's designs", async () => {
    const client = { role: "client", userId: "c" };
    expect(await mayGenerate(sqlWith([{}]), client, KIT)).toBe(true);
    expect(await mayGenerate(sqlWith([]), client, KIT)).toBe(false);
  });
});
