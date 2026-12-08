import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { appOrigin } from "@/lib/email";
import { slackAppConfig } from "@/lib/settings";
import { authorizeUrl, stateFor } from "@/lib/slackApp";

/**
 * "Add to Slack": sends the admin to Slack to pick a channel. Slack comes
 * back to /api/slack/callback with it.
 */

export const dynamic = "force-dynamic";

export async function GET() {
  const me = await requireAdmin();
  const origin = appOrigin();
  const { clientId } = await slackAppConfig();
  if (!clientId) {
    return NextResponse.redirect(
      `${origin}/admin/integrations?slack=${encodeURIComponent("Set up the Slack app first.")}`
    );
  }
  return NextResponse.redirect(authorizeUrl(clientId, origin, stateFor(me.id)));
}
