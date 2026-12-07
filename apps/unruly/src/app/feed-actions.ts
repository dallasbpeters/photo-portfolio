"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { webhook } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { HOOK_EVENT_KEYS, isHookEvent } from "@/lib/hookEvents";
import { newSecret, seal } from "@/lib/secretBox";
import {
  FIELD_KEYS,
  FIELDS,
  type FieldKey,
  feedConfig,
  SOURCES,
  type Source,
  saveField,
} from "@/lib/settings";
import { deliver } from "@/lib/webhooks";
import { identifier } from "@/stories/connectors/postgres";
import { briefFrom, CONNECTORS, chosenConnector } from "@/stories/load";
import { clearPushed } from "@/stories/push";

/**
 * What the Feed page on Admin does: the story source and its settings, the
 * webhook stories are pushed to, and the webhooks the app tells. Every one
 * checks the caller is an admin. A secret is shown once, when it is made,
 * and never again: only its last four characters after that.
 */

export interface FeedResult {
  error: string | null;
  /** A secret just made, to copy now. */
  secret?: string;
}

const done = (extra: Omit<FeedResult, "error"> = {}): FeedResult => {
  revalidatePath("/admin/feed");
  revalidatePath("/", "layout");
  return { error: null, ...extra };
};

const failed = (e: unknown): FeedResult => ({
  error: e instanceof Error ? e.message : "That didn't work.",
});

const isFieldKey = (key: string): key is FieldKey =>
  (FIELD_KEYS as string[]).includes(key);

const HTTPS = /^https:\/\//i;
const POSTGRES = /^postgres(ql)?:\/\//i;
const OK_STATUS = /^2\d\d$/;

/** Checks a value before it is kept, so a typo shows now, not on the Wire. */
const checked = (key: FieldKey, value: string) => {
  const clean = value.trim();
  if (!clean) {
    return clean;
  }
  if (
    key === "feed.source" &&
    !(SOURCES as readonly string[]).includes(clean)
  ) {
    throw new Error("Pick a source from the list.");
  }
  if (key === "feed.url" && !HTTPS.test(clean)) {
    throw new Error("The feed address must start with https://");
  }
  if (key === "feed.databaseUrl" && !POSTGRES.test(clean)) {
    throw new Error("The database address must start with postgresql://");
  }
  if (key === "feed.table" || key === "feed.orderBy") {
    identifier(clean, clean);
  }
  return clean;
};

/**
 * Saves the fields sent. A secret left blank stays as it is; `clear`
 * names the settings to remove, so their environment value applies again.
 */
export async function saveFeedSettings(
  values: Partial<Record<string, string>>,
  clear: string[] = []
): Promise<FeedResult> {
  try {
    const me = await requireAdmin();
    // Every value is checked before any is kept: one typo saves nothing.
    const saves: [FieldKey, string][] = [];
    for (const [key, value] of Object.entries(values)) {
      const kept = isFieldKey(key) && value !== undefined;
      if (kept && !(FIELDS[key].secret && !value.trim())) {
        saves.push([key, checked(key, value)]);
      }
    }
    for (const key of clear.filter(isFieldKey)) {
      saves.push([key, ""]);
    }
    await Promise.all(
      saves.map(([key, value]) => saveField(key, value, me.email))
    );
    return done();
  } catch (e) {
    return failed(e);
  }
}

export interface FeedTest {
  count: number;
  error: string | null;
  from: string;
  sample: boolean;
  titles: string[];
}

/** Reads a source now, as the Wire would: the chosen one, or the one named. */
export async function testFeed(source?: Source): Promise<FeedTest> {
  await requireAdmin();
  const config = await feedConfig();
  const connector =
    source && source !== "auto"
      ? (CONNECTORS.find((c) => c.key === source) ?? null)
      : chosenConnector(config);
  const brief = await briefFrom(connector, config);
  return {
    count: brief.stories.length,
    error: brief.error,
    from: brief.from,
    sample: brief.sample,
    titles: brief.stories.slice(0, 3).map((s) => s.title),
  };
}

/** A new secret for the story webhook. The old one stops working at once. */
export async function makeInboundSecret(): Promise<FeedResult> {
  try {
    const me = await requireAdmin();
    const secret = newSecret("unruly_in");
    await saveField("webhook.inboundSecret", secret, me.email);
    return done({ secret });
  } catch (e) {
    return failed(e);
  }
}

export async function clearPushedStories(): Promise<FeedResult> {
  try {
    await requireAdmin();
    await clearPushed();
    return done();
  } catch (e) {
    return failed(e);
  }
}

const eventsOf = (events: string[]) => {
  const kept = events.filter(isHookEvent);
  if (!kept.length) {
    throw new Error("Pick at least one thing to send.");
  }
  return HOOK_EVENT_KEYS.filter((e) => kept.includes(e));
};

export async function addWebhook(
  url: string,
  events: string[]
): Promise<FeedResult> {
  try {
    await requireAdmin();
    const clean = url.trim();
    if (!(HTTPS.test(clean) && URL.canParse(clean))) {
      throw new Error("A webhook address must start with https://");
    }
    const secret = newSecret("unruly_out");
    await db()
      .insert(webhook)
      .values({
        events: eventsOf(events),
        id: crypto.randomUUID(),
        secret: seal(secret),
        url: clean,
      });
    return done({ secret });
  } catch (e) {
    return failed(e);
  }
}

export async function setWebhook(
  id: string,
  change: { active?: boolean; events?: string[] }
): Promise<FeedResult> {
  try {
    await requireAdmin();
    await db()
      .update(webhook)
      .set({
        ...(change.active === undefined ? {} : { active: change.active }),
        ...(change.events ? { events: eventsOf(change.events) } : {}),
      })
      .where(eq(webhook.id, id));
    return done();
  } catch (e) {
    return failed(e);
  }
}

export async function removeWebhook(id: string): Promise<FeedResult> {
  try {
    await requireAdmin();
    await db().delete(webhook).where(eq(webhook.id, id));
    return done();
  } catch (e) {
    return failed(e);
  }
}

/** Sends a "ping" to one webhook, to check it answers. */
export async function pingWebhook(id: string): Promise<FeedResult> {
  try {
    const me = await requireAdmin();
    const [hook] = await db().select().from(webhook).where(eq(webhook.id, id));
    if (!hook) {
      throw new Error("That webhook is gone.");
    }
    const result = await deliver(hook, "ping", { by: me.email });
    revalidatePath("/admin/feed");
    return { error: OK_STATUS.test(result) ? null : `It answered: ${result}` };
  } catch (e) {
    return failed(e);
  }
}
