/**
 * The admin's Usage report (api/ai/usage.ts → UsagePanel): Claude tokens
 * spent by the canvas agent, from board_agent_calls (db/patches/055).
 * Shared so the endpoint and the page agree on the shape.
 */

export interface UsageTotals {
  cacheRead: number;
  cacheWrite: number;
  calls: number;
  cents: number;
  input: number;
  output: number;
}

export interface UsageReport {
  byBoard: (UsageTotals & {
    boardId: string;
    owner: UsageTotals;
    title: string;
    visitors: UsageTotals;
  })[];
  byDay: (UsageTotals & { day: string })[];
  days: number;
  total: UsageTotals;
}

export const USAGE_DAY_CHOICES = [7, 30, 90] as const;
export const DEFAULT_USAGE_DAYS = 30;

export const EMPTY_TOTALS: UsageTotals = {
  cacheRead: 0,
  cacheWrite: 0,
  calls: 0,
  cents: 0,
  input: 0,
  output: 0,
};

/** Days asked for, kept to the choices offered. */
export const usageDays = (raw: unknown): number => {
  const n = Number(raw);
  return (USAGE_DAY_CHOICES as readonly number[]).includes(n)
    ? n
    : DEFAULT_USAGE_DAYS;
};
