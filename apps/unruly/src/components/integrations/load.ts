import "server-only";
import { desc, eq, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { webhook } from "@/db/schema";
import { appOrigin } from "@/lib/email";
import { callbackUrl, manifestUrl } from "@/lib/slackApp";
import { slackAppOf } from "@/lib/teamSlack";
import type { Connected } from "./Integrations";
import type { SlackApp } from "./SlackConnect";

/** What an Integrations page reads: one owner's rows, and the Slack app. */

export const userOnly = (userId: string) => eq(webhook.userId, userId);

export const teamOnly = (teamId: string) => eq(webhook.teamId, teamId);

export const connectedWhere = async (where: SQL): Promise<Connected[]> => {
  const rows = await db()
    .select()
    .from(webhook)
    .where(where)
    .orderBy(desc(webhook.createdAt));
  return rows.map((h) => ({
    active: h.active,
    events: h.events,
    id: h.id,
    kind: h.kind,
    lastAt: h.lastAt?.toISOString() ?? null,
    lastResult: h.lastResult,
    name: h.name,
    url: h.url,
  }));
};

/** The team's own Slack app, as the Integrations page shows it. */
export const slackApp = async (teamId: string): Promise<SlackApp> => {
  const keys = await slackAppOf(teamId);
  const origin = appOrigin();
  return {
    callbackUrl: callbackUrl(origin),
    hasSecret: Boolean(keys.clientSecret),
    manifestUrl: manifestUrl(origin),
    ready: Boolean(keys.clientId && keys.clientSecret),
  };
};
