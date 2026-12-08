import { type NextRequest, NextResponse } from "next/server";
import { appOrigin } from "@/lib/email";
import { isScope, ownerFor, pageOf } from "@/lib/integrationOwner";
import { slackAppConfig } from "@/lib/settings";
import { authorizeUrl, stateFor } from "@/lib/slackApp";

/**
 * "Add to Slack": sends the person to Slack to pick a channel, for their
 * own posts (?scope=me), their team (?scope=team, owners only) or the
 * whole site (?scope=site, admins only). Slack comes back to
 * /api/slack/callback with it, the scope carried in the signed state.
 */

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const asked = request.nextUrl.searchParams.get("scope");
  const scope = isScope(asked) ? asked : "site";
  const origin = appOrigin();
  const back = (message: string) =>
    NextResponse.redirect(
      `${origin}${pageOf(scope)}?slack=${encodeURIComponent(message)}`
    );
  let me: Awaited<ReturnType<typeof ownerFor>>["me"];
  try {
    ({ me } = await ownerFor(scope));
  } catch (e) {
    return back(e instanceof Error ? e.message : "Slack wasn't connected.");
  }
  const { clientId } = await slackAppConfig();
  if (!clientId) {
    return back(
      "Slack isn't set up on this site yet. Paste a webhook address instead."
    );
  }
  return NextResponse.redirect(
    authorizeUrl(clientId, origin, stateFor(`${scope}:${me.id}`))
  );
}
