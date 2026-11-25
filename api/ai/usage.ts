import type { VercelRequest, VercelResponse } from "@vercel/node";
import { usageDays } from "../../config/usageReport.js";
import { usageReport } from "../_lib/agentUsage.js";
import { getBearerUser } from "../_lib/auth.js";
import { handleCors } from "../_lib/cors.js";
import { getSql } from "../_lib/db.js";

/**
 * GET ?days=7|30|90 — the admin's Usage report: Claude tokens the canvas
 * agent spent, by day and by board. Admin only.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) {
    return;
  }
  res.setHeader("Cache-Control", "private, no-store");
  if (!getBearerUser(req.headers.authorization)) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    return res
      .status(200)
      .json(await usageReport(getSql(), usageDays(req.query.days)));
  } catch (e) {
    console.error("[usage]", e);
    // 42P01: no such table; 42703: no such column. Either means the
    // migration has not reached this database yet.
    const code = (e as { code?: unknown } | null)?.code;
    const missing = code === "42P01" || code === "42703";
    return res.status(missing ? 503 : 500).json({
      error: missing
        ? "Usage isn't recorded on this site yet: run the database migration (db/patches/055)."
        : "Could not read usage just now. Try again in a moment.",
    });
  }
}
