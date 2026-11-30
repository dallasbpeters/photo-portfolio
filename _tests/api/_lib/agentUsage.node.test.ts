import { describe, expect, it } from "vitest";
import { usageReport } from "../../../api/_lib/agentUsage.js";
import type { getSql } from "../../../api/_lib/db.js";
import { usageDays } from "../../../config/usageReport.js";

const sums = (calls: number, cents: number) => ({
  cache_read: "100",
  cache_write: "10",
  calls: String(calls),
  cents: String(cents),
  input: "1000",
  output: "200",
});

/** A database that answers the day query, then the board query. */
const fakeSql = (answers: unknown[][]) => {
  let call = 0;
  return (() => {
    const rows = answers[call] ?? [];
    call += 1;
    return Promise.resolve(rows);
  }) as unknown as ReturnType<typeof getSql>;
};

describe("the Usage report", () => {
  it("adds up days, and keeps a board's owner and visitor spend apart", async () => {
    const report = await usageReport(
      fakeSql([
        [
          { ...sums(2, 30), day: "2026-11-25" },
          { ...sums(1, 5), day: "2026-11-24" },
        ],
        [
          { ...sums(2, 30), board_id: "b", mode: "owner", title: "Test" },
          { ...sums(1, 5), board_id: "b", mode: "visitor", title: "Test" },
        ],
      ]),
      30
    );
    expect(report.total).toMatchObject({ calls: 3, cents: 35, input: 2000 });
    expect(report.byBoard).toHaveLength(1);
    expect(report.byBoard[0]).toMatchObject({
      calls: 3,
      cents: 35,
      owner: { cents: 30 },
      visitors: { cents: 5 },
    });
  });

  it("takes only the day ranges it offers", () => {
    expect(usageDays("7")).toBe(7);
    expect(usageDays("365")).toBe(30);
    expect(usageDays(undefined)).toBe(30);
  });
});
