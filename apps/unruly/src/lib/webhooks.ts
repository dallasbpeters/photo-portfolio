import "server-only";
import { and, eq, isNull, or, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { webhook } from "@/db/schema";
import type { HookEvent } from "./hookEvents";
import { messageFor, slackBody, teamsBody } from "./hookMessages";
import { open, signatureOf } from "./secretBox";

/**
 * Telling other systems what happened. An event goes to the integrations
 * of the person it is about, of their team, and of the whole site. Each
 * gets a POST for the events it chose:
 *
 *   { "event": "draft.posted", "at": "2026-12-07T…", "data": { … } }
 *
 * signed with its own secret: X-Unruly-Signature is `sha256=` and the
 * HMAC-SHA256 of the exact body. A webhook that fails is noted on its
 * Integrations page and never stops what the person was doing.
 */

const WAIT_MS = 5000;

type Hook = typeof webhook.$inferSelect;

/** Where to send, and what: a channel message, or signed JSON. */
const requestFor = (
  hook: Pick<Hook, "kind" | "secret" | "url">,
  event: HookEvent | "ping",
  data: Record<string, unknown>
): { body: string; headers: Record<string, string>; to: string } => {
  if (hook.kind === "slack" || hook.kind === "teams") {
    const message = messageFor(event, data);
    return {
      body: JSON.stringify(
        hook.kind === "slack" ? slackBody(message) : teamsBody(message)
      ),
      headers: { "Content-Type": "application/json" },
      to: open(hook.secret),
    };
  }
  const body = JSON.stringify({ at: new Date().toISOString(), data, event });
  return {
    body,
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "Unruly-Authors-Webhook",
      "X-Unruly-Delivery": crypto.randomUUID(),
      "X-Unruly-Event": event,
      "X-Unruly-Signature": signatureOf(open(hook.secret), body),
    },
    to: hook.url,
  };
};

export const deliver = async (
  hook: Pick<Hook, "id" | "kind" | "secret" | "url">,
  event: HookEvent | "ping",
  data: Record<string, unknown>
): Promise<string> => {
  let result: string;
  try {
    const { body, headers, to } = requestFor(hook, event, data);
    const response = await fetch(to, {
      body,
      headers,
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(WAIT_MS),
    });
    result = `${response.status}`;
  } catch (e) {
    result = e instanceof Error ? e.message : "could not be sent";
  }
  await db()
    .update(webhook)
    .set({ lastAt: new Date(), lastResult: result.slice(0, 200) })
    .where(eq(webhook.id, hook.id));
  return result;
};

/**
 * Whose integrations hear an event: the person it is about, their team,
 * and (unless `site` is false) the site's own, set by an admin.
 */
export interface Audience {
  site?: boolean;
  teamId?: string | null;
  userId?: string | null;
}

const owners = ({ site = true, teamId, userId }: Audience) => {
  const who: SQL[] = [];
  if (site) {
    who.push(and(isNull(webhook.userId), isNull(webhook.teamId)) as SQL);
  }
  if (teamId) {
    who.push(eq(webhook.teamId, teamId));
  }
  if (userId) {
    who.push(eq(webhook.userId, userId));
  }
  return who;
};

/** Sends an event to every active webhook in its audience. Never throws. */
export const emit = async (
  event: HookEvent,
  data: Record<string, unknown>,
  to: Audience = {}
): Promise<void> => {
  try {
    const who = owners(to);
    if (!who.length) {
      return;
    }
    const hooks = await db()
      .select()
      .from(webhook)
      .where(and(eq(webhook.active, true), or(...who)));
    await Promise.all(
      hooks
        .filter((h) => h.events.includes(event))
        .map((h) => deliver(h, event, data))
    );
  } catch (e) {
    console.error(`Webhook ${event} not sent:`, e);
  }
};
