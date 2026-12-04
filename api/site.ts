import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getSql } from "./_lib/db.js";
import { handleLiveSite } from "./_lib/liveSite.js";

/** A board's live website page (_lib/liveSite.ts). Public. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    return await handleLiveSite(getSql(), req, res);
  } catch (error) {
    console.error("[site]", error);
    return res.status(500).json({ error: "Could not load this page" });
  }
}
