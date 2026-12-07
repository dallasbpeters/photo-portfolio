import { type NextRequest, NextResponse } from "next/server";
import { sameSecret } from "@/lib/secretBox";
import { feedConfig } from "@/lib/settings";
import { pushStories } from "@/stories/push";

/**
 * The app's story webhook. Another system — the Slack intel agents, a
 * script, a database trigger — POSTs stories here as JSON, with the secret
 * from the Admin page as a bearer token:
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
  const { inboundSecret } = await feedConfig();
  if (!inboundSecret) {
    return answer(503, {
      error: "The webhook isn't set up. Make its secret on the Admin page.",
    });
  }
  const given = secretFrom(request);
  if (!(given && sameSecret(given, inboundSecret))) {
    return answer(401, { error: "Wrong or missing secret." });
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
    return answer(200, { ok: true, ...(await pushStories(body)) });
  } catch (e) {
    return answer(400, {
      error: e instanceof Error ? e.message : "Those stories couldn't be kept.",
    });
  }
}

/** A quick check the address is right, with no secret needed. */
export async function GET() {
  const { inboundSecret } = await feedConfig();
  return answer(200, {
    ok: true,
    ready: Boolean(inboundSecret),
    use: "POST stories as JSON with Authorization: Bearer <secret>",
  });
}
