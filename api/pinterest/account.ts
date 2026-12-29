import { randomBytes } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  canConnectPinterest,
  isPinterestConfigured,
} from "../../config/pinterest.js";
import { getBearerUser } from "../_lib/auth.js";
import { handleCors } from "../_lib/cors.js";
import { getSql } from "../_lib/db.js";
import {
  accountName,
  authorizeUrl,
  boardPins,
  clearTokens,
  listBoards,
  usableToken,
} from "../_lib/pinterestAccount.js";

/**
 * The admin's connected Pinterest account, one endpoint by `action`:
 * status, connect (the consent URL), boards, pins (one board, paged).
 * DELETE disconnects. The callback is api/pinterest/callback.
 */

const BOARD_ID = /^\d{1,32}$/;
const BOOKMARK = /^[\w=+/-]{1,400}$/;

const startConnect = async (userId: string, raw: unknown) => {
  const returnTo =
    typeof raw === "string" && raw.startsWith("/") && !raw.startsWith("//")
      ? raw
      : "/admin/boards";
  const state = `${randomBytes(24).toString("base64url")}.${Buffer.from(returnTo).toString("base64url")}`;
  const sql = getSql();
  // Old handshakes nobody finished are dropped as new ones start.
  await sql`DELETE FROM pinterest_oauth_states
    WHERE created_at < now() - interval '1 hour'`;
  await sql`INSERT INTO pinterest_oauth_states (state, user_id)
    VALUES (${state}, ${userId})`;
  return { url: authorizeUrl(state) };
};

/** One page of a board's pins, or null when the board or page is not valid. */
const pinsPage = (token: string, query: VercelRequest["query"]) => {
  const board = String(query.board ?? "");
  const bookmark = String(query.bookmark ?? "");
  if (!(BOARD_ID.test(board) && (bookmark === "" || BOOKMARK.test(bookmark)))) {
    return null;
  }
  return boardPins(token, board, bookmark || null);
};

/** What is missing for this action, or null when it can go ahead. */
const missingSetup = (action: string): string | null => {
  if (action === "connect" && !canConnectPinterest()) {
    return "Pinterest sign-in is not set up — add PINTEREST_CLIENT_ID and PINTEREST_CLIENT_SECRET.";
  }
  return isPinterestConfigured()
    ? null
    : "Pinterest is not set up — add PINTEREST_API_TOKEN, or the app's id and secret.";
};

const errorOf = (err: unknown) =>
  err instanceof Error ? err.message : "Pinterest did not answer";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) {
    return;
  }
  const user = getBearerUser(req.headers.authorization);
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const sql = getSql();
  if (req.method === "DELETE") {
    await clearTokens(sql, user.userId);
    return res.status(200).json({ connected: false });
  }
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET, DELETE");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const configured = isPinterestConfigured();
  const action = String(req.query.action ?? "status");
  const missing = missingSetup(action);
  if (missing) {
    return action === "status"
      ? res
          .status(200)
          .json({ configured, connected: false, studio: false, username: null })
      : res.status(503).json({ error: missing });
  }
  if (action === "connect") {
    return res
      .status(200)
      .json(await startConnect(user.userId, req.query.returnTo));
  }
  try {
    const account = await usableToken(sql, user.userId);
    if (action === "status") {
      return res.status(200).json({
        configured,
        connected: account !== null,
        studio: account?.studio ?? false,
        username:
          account?.username ??
          (account ? await accountName(account.token) : null),
      });
    }
    if (!account) {
      return res.status(409).json({ error: "Connect Pinterest first" });
    }
    if (action === "boards") {
      return res.status(200).json({ boards: await listBoards(account.token) });
    }
    if (action === "pins") {
      const page = await pinsPage(account.token, req.query);
      return page
        ? res.status(200).json(page)
        : res.status(400).json({ error: "That board is not known" });
    }
    return res.status(400).json({ error: "Unknown action" });
  } catch (err) {
    console.error("[pinterest]", errorOf(err));
    return res.status(502).json({ error: `Pinterest: ${errorOf(err)}` });
  }
}
