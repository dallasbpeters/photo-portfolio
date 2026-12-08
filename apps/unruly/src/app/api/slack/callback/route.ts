import { type NextRequest, NextResponse } from "next/server";
import { CATALOG } from "@/components/integrations/catalog";
import { addIntegration } from "@/lib/addIntegration";
import { requireUser } from "@/lib/auth";
import { appOrigin } from "@/lib/email";
import { INTEGRATIONS_PAGE, isScope, ownerFor } from "@/lib/integrationOwner";
import { captureServerEvent } from "@/lib/posthog-server";
import { checkState, exchangeCode } from "@/lib/slackApp";
import { teamIdOf } from "@/lib/team";
import { slackAppOf } from "@/lib/teamSlack";

/**
 * Slack sends the person back here with a one-time code. The code becomes
 * the chosen channel's webhook address, saved like a pasted one for the
 * owner named in the state (them, or their team) and sent a
 * hello. Their Integrations page then says how it went (?slack=).
 */

export const dynamic = "force-dynamic";

const SLACK_DEFAULTS = CATALOG.find((c) => c.kind === "slack")?.defaults ?? [];

export async function GET(request: NextRequest) {
  const me = await requireUser();
  const origin = appOrigin();
  const params = request.nextUrl.searchParams;
  const state = params.get("state") ?? "";
  // The state's first part is "<scope>:<user id>", signed (lib/slackApp).
  const asked = state.split(".")[0]?.split(":")[0];
  const scope = isScope(asked) ? asked : "me";
  const back = (message: string) =>
    NextResponse.redirect(
      `${origin}${INTEGRATIONS_PAGE}?slack=${encodeURIComponent(message)}`
    );
  if (params.get("error")) {
    return back("Slack wasn't connected: you cancelled it in Slack.");
  }
  const code = params.get("code") ?? "";
  if (!(code && checkState(state, `${scope}:${me.id}`))) {
    return back("That Slack sign-in ran out, or wasn't yours. Try again.");
  }
  try {
    const { teamId, userId } = await ownerFor(scope);
    const ownTeam = await teamIdOf(me.id);
    if (!ownTeam) {
      throw new Error("You aren't on a team.");
    }
    const slack = await exchangeCode(await slackAppOf(ownTeam), code, origin);
    await addIntegration({
      address: slack.url,
      events: SLACK_DEFAULTS,
      kind: "slack",
      name: [slack.channel, slack.team].filter(Boolean).join(" · "),
      teamId,
      userId,
    });
    await captureServerEvent(me.id, "integration_connected", {
      event_count: SLACK_DEFAULTS.length,
      kind: "slack",
      scope,
      via: "add_to_slack",
    });
    return back(`connected:${slack.channel || "the channel"}`);
  } catch (e) {
    return back(e instanceof Error ? e.message : "Slack wasn't connected.");
  }
}
