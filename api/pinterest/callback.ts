import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getSql } from "../_lib/db.js";
import { exchangeCode, saveTokens } from "../_lib/pinterestAccount.js";

/**
 * Where Pinterest sends the browser after the admin allows the connection.
 * The one-time state parked by api/pinterest/account (connect) names the
 * user and the page to go back to.
 */

const FALLBACK = "/admin/boards";

const returnPathOf = (state: string): string => {
  const dot = state.indexOf(".");
  if (dot <= 0) {
    return FALLBACK;
  }
  try {
    const path = Buffer.from(state.slice(dot + 1), "base64url").toString(
      "utf8"
    );
    return path.startsWith("/") && !path.startsWith("//") ? path : FALLBACK;
  } catch {
    return FALLBACK;
  }
};

const withFlag = (path: string, value: string) =>
  `${path}${path.includes("?") ? "&" : "?"}pinterest=${value}`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const state = typeof req.query.state === "string" ? req.query.state : "";
  const code = typeof req.query.code === "string" ? req.query.code : "";
  const returnTo = returnPathOf(state);
  if (!(state && code)) {
    return res.redirect(withFlag(returnTo, "error"));
  }
  const sql = getSql();
  const pending = (await sql`
    SELECT user_id FROM pinterest_oauth_states
    WHERE state = ${state} AND created_at > now() - interval '1 hour'
    LIMIT 1`) as { user_id: string }[];
  // One-time: used up whether the exchange works or not.
  await sql`DELETE FROM pinterest_oauth_states WHERE state = ${state}`;
  if (pending.length === 0) {
    return res.redirect(withFlag(returnTo, "error"));
  }
  try {
    await saveTokens(sql, pending[0].user_id, await exchangeCode(code));
    return res.redirect(withFlag(returnTo, "connected"));
  } catch (error) {
    console.error(
      "Pinterest token exchange failed:",
      error instanceof Error ? error.message : error
    );
    return res.redirect(withFlag(returnTo, "error"));
  }
}
