import { type NextRequest, NextResponse } from "next/server";
import { CATALOG } from "@/components/integrations/catalog";
import { addIntegration } from "@/lib/addIntegration";
import { requireAdmin } from "@/lib/auth";
import { appOrigin } from "@/lib/email";
import { captureServerEvent } from "@/lib/posthog-server";
import { slackAppConfig } from "@/lib/settings";
import { checkState, exchangeCode } from "@/lib/slackApp";

/**
 * Slack sends the admin back here with a one-time code. The code becomes
 * the chosen channel's webhook address, saved like a pasted one and sent a
 * hello. The page then says how it went (?slack=).
 */

export const dynamic = "force-dynamic";

const SLACK_DEFAULTS = CATALOG.find((c) => c.kind === "slack")?.defaults ?? [];

export async function GET(request: NextRequest) {
  const me = await requireAdmin();
  const origin = appOrigin();
  const back = (message: string) =>
    NextResponse.redirect(
      `${origin}/admin/integrations?slack=${encodeURIComponent(message)}`
    );
  const params = request.nextUrl.searchParams;
  if (params.get("error")) {
    return back("Slack wasn't connected: you cancelled it in Slack.");
  }
  const code = params.get("code") ?? "";
  if (!(code && checkState(params.get("state") ?? "", me.id))) {
    return back("That Slack sign-in ran out, or wasn't yours. Try again.");
  }
  try {
    const slack = await exchangeCode(await slackAppConfig(), code, origin);
    await addIntegration({
      address: slack.url,
      events: SLACK_DEFAULTS,
      kind: "slack",
      name: [slack.channel, slack.team].filter(Boolean).join(" · "),
    });
    await captureServerEvent(me.id, "integration_connected", {
      event_count: SLACK_DEFAULTS.length,
      kind: "slack",
      via: "add_to_slack",
    });
    return back(`connected:${slack.channel || "the channel"}`);
  } catch (e) {
    return back(e instanceof Error ? e.message : "Slack wasn't connected.");
  }
}
