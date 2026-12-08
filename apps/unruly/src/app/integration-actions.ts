"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { webhook } from "@/db/schema";
import { addIntegration } from "@/lib/addIntegration";
import { requireAdmin } from "@/lib/auth";
import { HOOK_EVENT_KEYS, isHookEvent } from "@/lib/hookEvents";
import {
  type IntegrationScope,
  ownerFor,
  scopeOf,
} from "@/lib/integrationOwner";
import { captureServerEvent } from "@/lib/posthog-server";
import { type FieldKey, saveField } from "@/lib/settings";
import { deliver } from "@/lib/webhooks";

/**
 * The Integrations pages: Slack and Teams channels, and webhooks for
 * Zapier, Make or anything else. Each belongs to one of three owners:
 *
 * - "me": a person's own, told about their own posts;
 * - "team": a team's, set by its owner, told about every member;
 * - "site": the whole site's, set by any admin, told about everything.
 *
 * Only that owner can see or change one. A Slack or Teams address is a
 * secret in itself, so it is kept sealed and shown only by its end.
 */

export type IntegrationKind = "slack" | "teams" | "webhook";
export type { IntegrationScope } from "@/lib/integrationOwner";

/** The integration, if the signed-in person may change it. */
const mine = async (id: string) => {
  const [hook] = await db().select().from(webhook).where(eq(webhook.id, id));
  if (!hook) {
    throw new Error("That integration is gone.");
  }
  const owner = await ownerFor(scopeOf(hook));
  const same =
    (hook.userId ?? null) === owner.userId &&
    (hook.teamId ?? null) === owner.teamId;
  if (!same) {
    throw new Error("That integration isn't yours to change.");
  }
  return { hook, me: owner.me };
};

export interface IntegrationResult {
  error: string | null;
  /** A webhook's signing secret, shown this once. */
  secret?: string;
}

const refresh = () => {
  revalidatePath("/admin/integrations");
  revalidatePath("/integrations");
};

const done = (
  extra: Omit<IntegrationResult, "error"> = {}
): IntegrationResult => {
  refresh();
  return { error: null, ...extra };
};

const failed = (e: unknown): IntegrationResult => ({
  error: e instanceof Error ? e.message : "That didn't work.",
});

const OK_STATUS = /^2\d\d$/;
const SLACK = /^https:\/\/hooks\.slack\.com\/(services|workflows|triggers)\//;
const TEAMS =
  /^https:\/\/([a-z0-9-]+\.)*(webhook\.office\.com|logic\.azure\.com|powerplatform\.com|environment\.api\.powerplatform\.com)\//i;
const HTTPS = /^https:\/\//i;

const eventsOf = (events: string[]) => {
  const kept = events.filter(isHookEvent);
  if (!kept.length) {
    throw new Error("Pick at least one thing to send.");
  }
  return HOOK_EVENT_KEYS.filter((e) => kept.includes(e));
};

const checkAddress = (kind: IntegrationKind, address: string) => {
  if (!URL.canParse(address)) {
    throw new Error("Paste the whole address, starting with https://");
  }
  if (kind === "slack" && !SLACK.test(address)) {
    throw new Error(
      "That isn't a Slack webhook address. It starts with https://hooks.slack.com/"
    );
  }
  if (kind === "teams" && !TEAMS.test(address)) {
    throw new Error(
      "That isn't a Teams workflow address. Copy it from the workflow's \"When a Teams webhook request is received\" step."
    );
  }
  if (kind === "webhook" && !HTTPS.test(address)) {
    throw new Error("A webhook address must start with https://");
  }
};

export async function connectIntegration(input: {
  address: string;
  events: string[];
  kind: IntegrationKind;
  name: string;
  scope: IntegrationScope;
}): Promise<IntegrationResult> {
  try {
    const { me, teamId, userId } = await ownerFor(input.scope);
    const address = input.address.trim();
    checkAddress(input.kind, address);
    const events = eventsOf(input.events);
    const { secret } = await addIntegration({
      address,
      events,
      kind: input.kind,
      name: input.name,
      teamId,
      userId,
    });
    await captureServerEvent(me.id, "integration_connected", {
      event_count: events.length,
      kind: input.kind,
      scope: input.scope,
    });
    return done(secret ? { secret } : {});
  } catch (e) {
    return failed(e);
  }
}

export async function changeIntegration(
  id: string,
  change: { active?: boolean; events?: string[]; name?: string }
): Promise<IntegrationResult> {
  try {
    await mine(id);
    await db()
      .update(webhook)
      .set({
        ...(change.active === undefined ? {} : { active: change.active }),
        ...(change.events ? { events: eventsOf(change.events) } : {}),
        ...(change.name === undefined
          ? {}
          : { name: change.name.trim().slice(0, 80) || null }),
      })
      .where(eq(webhook.id, id));
    return done();
  } catch (e) {
    return failed(e);
  }
}

export async function removeIntegration(
  id: string
): Promise<IntegrationResult> {
  try {
    await mine(id);
    await db().delete(webhook).where(eq(webhook.id, id));
    return done();
  } catch (e) {
    return failed(e);
  }
}

/** Sends a test message, to check it still arrives. */
export async function testIntegration(id: string): Promise<IntegrationResult> {
  try {
    const { hook, me } = await mine(id);
    const result = await deliver(hook, "ping", { by: me.email });
    refresh();
    return {
      error: OK_STATUS.test(result) ? null : `It answered: ${result}`,
    };
  } catch (e) {
    return failed(e);
  }
}

/** The Slack app's Client ID and Secret, for "Add to Slack" (lib/slackApp). */
export async function saveSlackApp(input: {
  clientId: string;
  clientSecret: string;
}): Promise<IntegrationResult> {
  try {
    const me = await requireAdmin();
    const clientId = input.clientId.trim();
    if (!clientId) {
      throw new Error("Paste the Client ID from the app's Basic Information.");
    }
    const fields: [FieldKey, string][] = [["slack.clientId", clientId]];
    // An empty secret field keeps the one saved before.
    if (input.clientSecret.trim()) {
      fields.push(["slack.clientSecret", input.clientSecret]);
    }
    await Promise.all(
      fields.map(([key, value]) => saveField(key, value, me.email))
    );
    return done();
  } catch (e) {
    return failed(e);
  }
}
