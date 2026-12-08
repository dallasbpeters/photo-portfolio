import "server-only";
import { and, desc, eq, isNull, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { webhook } from "@/db/schema";
import { appOrigin } from "@/lib/email";
import { fieldStates, slackAppConfig } from "@/lib/settings";
import { callbackUrl, manifestUrl } from "@/lib/slackApp";
import type { Connected } from "./Integrations";
import type { SlackApp } from "./SlackConnect";

/** What an Integrations page reads: one owner's rows, and the Slack app. */

export const SITE_ONLY = and(
  isNull(webhook.userId),
  isNull(webhook.teamId)
) as SQL;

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

export const slackApp = async (): Promise<SlackApp> => {
  const [config, states] = await Promise.all([slackAppConfig(), fieldStates()]);
  const origin = appOrigin();
  return {
    callbackUrl: callbackUrl(origin),
    from: states["slack.clientId"].from,
    hasSecret: Boolean(config.clientSecret),
    manifestUrl: manifestUrl(origin),
    ready: Boolean(config.clientId && config.clientSecret),
  };
};
