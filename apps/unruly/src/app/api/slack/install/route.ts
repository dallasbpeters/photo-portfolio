import { type NextRequest, NextResponse } from "next/server";
import { appOrigin } from "@/lib/email";
import { INTEGRATIONS_PAGE, isScope, ownerFor } from "@/lib/integrationOwner";
import { authorizeUrl, stateFor } from "@/lib/slackApp";
import { teamIdOf } from "@/lib/team";
import { slackAppOf } from "@/lib/teamSlack";

/**
 * "Add to Slack": sends the person to Slack to pick a channel, for their
 * own posts (?scope=me) or their team (?scope=team, owners only). Slack
 * comes back to
 * /api/slack/callback with it, the scope carried in the signed state.
 */

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const asked = request.nextUrl.searchParams.get("scope");
  const scope = isScope(asked) ? asked : "me";
  const origin = appOrigin();
  const back = (message: string) =>
    NextResponse.redirect(
      `${origin}${INTEGRATIONS_PAGE}?slack=${encodeURIComponent(message)}`
    );
  let me: Awaited<ReturnType<typeof ownerFor>>["me"];
  try {
    ({ me } = await ownerFor(scope));
  } catch (e) {
    return back(e instanceof Error ? e.message : "Slack wasn't connected.");
  }
  // The team's own Slack app, for a person's channel and the team's alike.
  const teamId = await teamIdOf(me.id);
  const { clientId } = teamId ? await slackAppOf(teamId) : { clientId: "" };
  if (!clientId) {
    return back(
      "Your team hasn't set up its Slack app yet. Paste a webhook address instead."
    );
  }
  return NextResponse.redirect(
    authorizeUrl(clientId, origin, stateFor(`${scope}:${me.id}`))
  );
}
