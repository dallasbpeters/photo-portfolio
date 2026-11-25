import type { UsageReport } from "../../config/usageReport";
import { apiBase, jsonHeaders, readPageError } from "./portfolioService";

/** The admin's Usage report (api/ai/usage.ts). */
export const usageApi = {
  report: async (days: number): Promise<UsageReport> => {
    const res = await fetch(`${apiBase()}/api/ai/usage?days=${days}`, {
      headers: jsonHeaders(),
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not read usage"));
    }
    return (await res.json()) as UsageReport;
  },
};
