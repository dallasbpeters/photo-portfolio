import { teamActive } from "@/lib/billing";
import { profileFor } from "@/lib/data";
import { issuer, userForToken } from "@/lib/oauth";
import { CORS, json, preflight } from "@/lib/oauthHttp";
import { teamIdOf, teamOf } from "@/lib/team";
import { handleRpc, type McpTool, type RpcRequest, ToolError } from "@/mcp/rpc";
import { TOOLS, type ToolContext } from "@/mcp/tools";

/**
 * The Claude connector: Model Context Protocol over HTTP, one JSON answer
 * per request. Each call carries the person's access token (lib/oauth);
 * without a good one the answer says where to sign in, which is how Claude
 * starts the sign-in on its own.
 */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const unauthorized = () =>
  new Response(JSON.stringify({ error: "invalid_token" }), {
    headers: {
      ...CORS,
      "Content-Type": "application/json",
      "WWW-Authenticate": `Bearer resource_metadata="${issuer()}/.well-known/oauth-protected-resource", error="invalid_token"`,
    },
    status: 401,
  });

const bearer = (request: Request) => {
  const header = request.headers.get("authorization") ?? "";
  return header.toLowerCase().startsWith("bearer ")
    ? header.slice(7).trim()
    : "";
};

/**
 * Why the person can't use the tools yet, if they can't: the same rule as
 * the app's own pages (a team whose plan is in force, or an admin).
 */
const blockedFor = async (me: { id: string; role: string }) => {
  if (me.role === "admin") {
    return null;
  }
  const mine = await teamOf(me.id);
  if (!mine) {
    return "Your account isn't on a team yet. Start one or join one in Unruly Authors first.";
  }
  return (await teamActive(mine.team.id))
    ? null
    : "Your team's plan isn't active. Its owner can start it in Unruly Authors.";
};

/** Every tool, each answering with why it can't run. */
const stopped = (why: string): McpTool<ToolContext>[] =>
  TOOLS.map((tool) => ({
    ...tool,
    run: () => Promise.reject(new ToolError(why)),
  }));

export async function POST(request: Request) {
  const token = bearer(request);
  const me = token ? await userForToken(token) : null;
  if (!me) {
    return unauthorized();
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(
      {
        error: { code: -32_700, message: "Parse error" },
        id: null,
        jsonrpc: "2.0",
      },
      400
    );
  }
  const [profile, blocked, teamId] = await Promise.all([
    profileFor(me),
    blockedFor(me),
    teamIdOf(me.id),
  ]);
  const tools = blocked ? stopped(blocked) : TOOLS;
  const ctx: ToolContext = { me, profile, teamId };
  const messages = (Array.isArray(body) ? body : [body]) as RpcRequest[];
  const answers = (
    await Promise.all(messages.map((m) => handleRpc(m, tools, ctx)))
  ).filter((a) => a !== null);
  if (!answers.length) {
    // Only notifications: accepted, nothing to say.
    return new Response(null, { headers: CORS, status: 202 });
  }
  return json(Array.isArray(body) ? answers : answers[0]);
}

/** No server-to-Claude stream: every answer comes back on its POST. */
export function GET() {
  return new Response(null, {
    headers: { ...CORS, Allow: "POST, OPTIONS" },
    status: 405,
  });
}

export const OPTIONS = preflight;
