import "server-only";
import { OAuthError } from "./oauth";

/**
 * How the connector's routes answer. Open to any origin (CORS): nothing
 * here uses cookies, so a page elsewhere gains nothing a server couldn't.
 */

export const CORS = {
  "Access-Control-Allow-Headers":
    "Authorization, Content-Type, Mcp-Protocol-Version, Mcp-Session-Id",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id",
};

export const json = (body: unknown, status = 200, headers = {}) =>
  Response.json(body, {
    headers: { ...CORS, "Cache-Control": "no-store", ...headers },
    status,
  });

/** An OAuth error as RFC 6749 writes it; anything else is the server's. */
export const oauthFailure = (e: unknown) => {
  if (e instanceof OAuthError) {
    return json({ error: e.code, error_description: e.message }, 400);
  }
  console.error("[oauth]", e);
  return json({ error: "server_error" }, 500);
};

export const preflight = () =>
  new Response(null, { headers: CORS, status: 204 });
