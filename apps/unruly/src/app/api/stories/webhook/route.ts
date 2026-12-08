import { type NextRequest, NextResponse } from "next/server";
import { teamForInboundSecret } from "@/lib/settings";
import { pushStories } from "@/stories/push";

/**
 * The story webhook. Another system — the Slack intel agents, a script, a
 * database trigger — POSTs stories here as JSON, with a team's secret
 * (from that team's Feed page) as a bearer token. The secret says which
 * team the stories are for; one address serves every team:
 *
 *   curl -X POST https://www.unruly-authors.com/api/stories/webhook \
 *     -H "Authorization: Bearer $SECRET" -H "Content-Type: application/json" \
 *     -d '{"stories":[{"id":"s1","title":"…","summary":"…","url":"…"}]}'
 *
 * The body is one story, a list, or a list under stories, items or data,
 * with each story's fields read by their own names (stories/model.ts).
 * `{"delete":["s1"]}` takes stories out.
 */

export const dynamic = "force-dynamic";

const MAX_BYTES = 1_000_000;
const BEARER = /^Bearer\s+/i;

const answer = (status: number, body: Record<string, unknown>) =>
  NextResponse.json(body, { status });

const secretFrom = (request: NextRequest) =>
  request.headers.get("authorization")?.replace(BEARER, "") ??
  request.headers.get("x-unruly-secret") ??
  "";

export async function POST(request: NextRequest) {
  const teamId = await teamForInboundSecret(secretFrom(request));
  if (!teamId) {
    return answer(401, {
      error:
        "Wrong or missing secret. Each team makes its own on its Feed page.",
    });
  }
  const text = await request.text();
  if (text.length > MAX_BYTES) {
    return answer(413, { error: "Send under 1 MB at a time." });
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return answer(400, { error: "The body isn't JSON." });
  }
  try {
    return answer(200, { ok: true, ...(await pushStories(teamId, body)) });
  } catch (e) {
    return answer(400, {
      error: e instanceof Error ? e.message : "Those stories couldn't be kept.",
    });
  }
}

/**
 * A quick check the address is right, with no secret needed. With a
 * team's secret, `ready` says it is a working one.
 */
export async function GET(request: NextRequest) {
  const given = secretFrom(request);
  return answer(200, {
    ok: true,
    ready: given ? Boolean(await teamForInboundSecret(given)) : true,
    use: "POST stories as JSON with Authorization: Bearer <your team's secret>",
  });
}
