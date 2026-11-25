import {
  EMPTY_TOTALS,
  type UsageReport,
  type UsageTotals,
} from "../../config/usageReport.js";
import type { getSql } from "./db.js";

/**
 * The Usage report's numbers, summed in the database: by day, by board (the
 * owner's calls and visitors' apart), and in all, over the last `days` days.
 */

type Sql = ReturnType<typeof getSql>;

interface SumRow {
  cache_read: number | string;
  cache_write: number | string;
  calls: number | string;
  cents: number | string;
  input: number | string;
  output: number | string;
}

/** Postgres sums arrive as strings past int4; read them as numbers. */
const totalsOf = (row: SumRow | undefined): UsageTotals =>
  row
    ? {
        cacheRead: Number(row.cache_read) || 0,
        cacheWrite: Number(row.cache_write) || 0,
        calls: Number(row.calls) || 0,
        cents: Number(row.cents) || 0,
        input: Number(row.input) || 0,
        output: Number(row.output) || 0,
      }
    : { ...EMPTY_TOTALS };

const add = (a: UsageTotals, b: UsageTotals): UsageTotals => ({
  cacheRead: a.cacheRead + b.cacheRead,
  cacheWrite: a.cacheWrite + b.cacheWrite,
  calls: a.calls + b.calls,
  cents: a.cents + b.cents,
  input: a.input + b.input,
  output: a.output + b.output,
});

export const usageReport = async (
  sql: Sql,
  days: number
): Promise<UsageReport> => {
  const since = `${days} days`;
  const byDay = (await sql`
    SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
      count(*) AS calls, sum(input_tokens) AS input,
      sum(output_tokens) AS output, sum(cache_read_tokens) AS cache_read,
      sum(cache_write_tokens) AS cache_write, sum(cents) AS cents
    FROM board_agent_calls
    WHERE created_at > now() - ${since}::interval
    GROUP BY 1 ORDER BY 1 DESC
  `) as (SumRow & { day: string })[];
  const byBoardMode = (await sql`
    SELECT c.board_id, coalesce(b.title, 'Deleted board') AS title, c.mode,
      count(*) AS calls, sum(c.input_tokens) AS input,
      sum(c.output_tokens) AS output, sum(c.cache_read_tokens) AS cache_read,
      sum(c.cache_write_tokens) AS cache_write, sum(c.cents) AS cents
    FROM board_agent_calls c LEFT JOIN boards b ON b.id = c.board_id
    WHERE c.created_at > now() - ${since}::interval
    GROUP BY c.board_id, b.title, c.mode
  `) as (SumRow & { board_id: string; mode: string; title: string })[];

  const boards = new Map<string, UsageReport["byBoard"][number]>();
  for (const row of byBoardMode) {
    const was = boards.get(row.board_id) ?? {
      ...EMPTY_TOTALS,
      boardId: row.board_id,
      owner: { ...EMPTY_TOTALS },
      title: row.title,
      visitors: { ...EMPTY_TOTALS },
    };
    const part = totalsOf(row);
    boards.set(row.board_id, {
      ...was,
      ...add(was, part),
      owner: row.mode === "owner" ? add(was.owner, part) : was.owner,
      visitors: row.mode === "visitor" ? add(was.visitors, part) : was.visitors,
    });
  }
  const daily = byDay.map((row) => ({ ...totalsOf(row), day: row.day }));
  return {
    byBoard: [...boards.values()].sort((a, b) => b.cents - a.cents),
    byDay: daily,
    days,
    total: daily.reduce(add, { ...EMPTY_TOTALS }),
  };
};
