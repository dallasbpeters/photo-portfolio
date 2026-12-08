import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { team } from "@/db/schema";
import { open, seal } from "./secretBox";

/**
 * A team's own Slack app: the Client ID and Secret behind its Add to Slack
 * button. Each team makes its own in its own Slack, so no app is shared and
 * no team's app can post into another team's workspace.
 */

export interface SlackAppKeys {
  clientId: string;
  clientSecret: string;
}

export const slackAppOf = async (teamId: string): Promise<SlackAppKeys> => {
  const [row] = await db()
    .select({ id: team.slackClientId, secret: team.slackClientSecret })
    .from(team)
    .where(eq(team.id, teamId));
  let clientSecret = "";
  if (row?.secret) {
    try {
      clientSecret = open(row.secret);
    } catch {
      // Sealed with a key that has changed: as good as not set.
      clientSecret = "";
    }
  }
  return { clientId: row?.id ?? "", clientSecret };
};

/** Saves the team's Slack app. An empty secret keeps the one saved before. */
export const saveSlackAppOf = async (
  teamId: string,
  keys: SlackAppKeys
): Promise<void> => {
  await db()
    .update(team)
    .set({
      slackClientId: keys.clientId,
      ...(keys.clientSecret.trim()
        ? { slackClientSecret: seal(keys.clientSecret.trim()) }
        : {}),
    })
    .where(eq(team.id, teamId));
};
