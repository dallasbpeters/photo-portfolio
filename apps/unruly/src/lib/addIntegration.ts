import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { webhook } from "@/db/schema";
import { newSecret, seal } from "./secretBox";
import { deliver } from "./webhooks";

/**
 * Saves a Slack or Teams channel, or a webhook, for its owner: one person,
 * one team, or (with neither) the whole site. A channel
 * gets a hello at once and is taken back out if it doesn't arrive, so a
 * wrong address shows now. Returns a webhook's signing secret, once.
 */

const OK_STATUS = /^2\d\d$/;

/** The address shortened for the page: its host and its last few letters. */
const shown = (address: string) => {
  const url = new URL(address);
  return `${url.hostname}/…${address.slice(-6)}`;
};

export const addIntegration = async (input: {
  address: string;
  events: string[];
  kind: "slack" | "teams" | "webhook";
  name: string;
  teamId?: string | null;
  userId?: string | null;
}): Promise<{ secret: string | null }> => {
  const channel = input.kind !== "webhook";
  const secret = channel ? null : newSecret("unruly_out");
  const id = crypto.randomUUID();
  const row = {
    events: input.events,
    id,
    kind: input.kind,
    name: input.name.trim().slice(0, 80) || null,
    secret: seal(channel ? input.address : (secret as string)),
    teamId: input.teamId ?? null,
    url: channel ? shown(input.address) : input.address,
    userId: input.userId ?? null,
  };
  await db().insert(webhook).values(row);
  if (channel) {
    const answer = await deliver(row, "ping", {});
    if (!OK_STATUS.test(answer)) {
      await db().delete(webhook).where(eq(webhook.id, id));
      throw new Error(
        `The channel didn't take the test message (${answer}). Check the address.`
      );
    }
  }
  return { secret };
};
