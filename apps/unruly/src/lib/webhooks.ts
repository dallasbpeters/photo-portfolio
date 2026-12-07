import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { webhook } from "@/db/schema";
import type { HookEvent } from "./hookEvents";
import { open, signatureOf } from "./secretBox";

/**
 * Telling other systems what happened. Each webhook on the Admin page gets
 * a POST for the events it chose:
 *
 *   { "event": "draft.posted", "at": "2026-12-07T…", "data": { … } }
 *
 * signed with its own secret: X-Unruly-Signature is `sha256=` and the
 * HMAC-SHA256 of the exact body. A webhook that fails is noted on the
 * Admin page and never stops what the person was doing.
 */

const WAIT_MS = 5000;

type Hook = typeof webhook.$inferSelect;

export const deliver = async (
  hook: Pick<Hook, "id" | "secret" | "url">,
  event: HookEvent | "ping",
  data: Record<string, unknown>
): Promise<string> => {
  const body = JSON.stringify({ at: new Date().toISOString(), data, event });
  let result: string;
  try {
    const response = await fetch(hook.url, {
      body,
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Unruly-Authors-Webhook",
        "X-Unruly-Delivery": crypto.randomUUID(),
        "X-Unruly-Event": event,
        "X-Unruly-Signature": signatureOf(open(hook.secret), body),
      },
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

/** Sends an event to every active webhook that wants it. Never throws. */
export const emit = async (
  event: HookEvent,
  data: Record<string, unknown>
): Promise<void> => {
  try {
    const hooks = await db()
      .select()
      .from(webhook)
      .where(eq(webhook.active, true));
    await Promise.all(
      hooks
        .filter((h) => h.events.includes(event))
        .map((h) => deliver(h, event, data))
    );
  } catch (e) {
    console.error(`Webhook ${event} not sent:`, e);
  }
};
