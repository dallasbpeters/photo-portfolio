"use server";
import { revalidatePath } from "next/cache";
import { newSecret } from "@/lib/secretBox";
import {
  type FeedConfig,
  feedConfig,
  SOURCES,
  type Source,
  saveTeamField,
  TEAM_FIELD_KEYS,
  TEAM_FIELDS,
  type TeamFieldKey,
} from "@/lib/settings";
import { requireOwner } from "@/lib/team";
import { feedAddresses } from "@/stories/connectors/feed";
import { identifier } from "@/stories/connectors/postgres";
import { briefFrom, CONNECTORS, chosenConnector } from "@/stories/load";
import { clearPushed, pushedSummary } from "@/stories/push";

/**
 * What a team's Feed page does: the team's story source and its settings,
 * and the team's own secret for the story webhook. Every one checks the
 * caller owns the team, and touches only that team's settings. A secret is
 * shown once, when it is made, and never again: only its last four
 * characters after that.
 */

export interface FeedResult {
  error: string | null;
  /** A secret just made, to copy now. */
  secret?: string;
}

const done = (extra: Omit<FeedResult, "error"> = {}): FeedResult => {
  revalidatePath("/team/feed");
  revalidatePath("/", "layout");
  return { error: null, ...extra };
};

const failed = (e: unknown): FeedResult => ({
  error: e instanceof Error ? e.message : "That didn't work.",
});

type FieldKey = TeamFieldKey;

const isFieldKey = (key: string): key is FieldKey =>
  (TEAM_FIELD_KEYS as string[]).includes(key);

const HTTPS = /^https:\/\//i;
const POSTGRES = /^postgres(ql)?:\/\//i;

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
  if (key === "feed.url") {
    const bad = feedAddresses(clean).find(
      (a) => !(HTTPS.test(a) && URL.canParse(a))
    );
    if (bad) {
      throw new Error(
        `"${bad}" isn't a web address. Each starts with https://`
      );
    }
    return feedAddresses(clean).join("\n");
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
 * names the settings to remove.
 */
export async function saveFeedSettings(
  values: Partial<Record<string, string>>,
  clear: string[] = []
): Promise<FeedResult> {
  try {
    const { me, team: mine } = await requireOwner();
    // Every value is checked before any is kept: one typo saves nothing.
    const saves: [FieldKey, string][] = [];
    for (const [key, value] of Object.entries(values)) {
      const kept = isFieldKey(key) && value !== undefined;
      if (kept && !(TEAM_FIELDS[key].secret && !value.trim())) {
        saves.push([key, checked(key, value)]);
      }
    }
    for (const key of clear.filter(isFieldKey)) {
      saves.push([key, ""]);
    }
    await Promise.all(
      saves.map(([key, value]) => saveTeamField(mine.id, key, value, me.email))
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

const asTest = async (
  source: Source,
  config: FeedConfig
): Promise<FeedTest> => {
  const connector =
    source === "auto"
      ? chosenConnector(config)
      : (CONNECTORS.find((c) => c.key === source) ?? null);
  const brief = await briefFrom(connector, config);
  return {
    count: brief.stories.length,
    error: brief.error,
    from: brief.from,
    sample: brief.sample,
    titles: brief.stories.slice(0, 3).map((s) => s.title),
  };
};

/** Reads a source now, as the Wire would: the chosen one, or the one named. */
export async function testFeed(source?: Source): Promise<FeedTest> {
  const { team: mine } = await requireOwner();
  const config = await feedConfig(mine.id);
  return asTest(source ?? config.source, config);
}

/** The settings a form names, over the saved ones: blank keeps the saved. */
const CONFIG_OF: Partial<Record<FieldKey, keyof FeedConfig>> = {
  "feed.databaseUrl": "databaseUrl",
  "feed.orderBy": "orderBy",
  "feed.table": "table",
  "feed.token": "token",
  "feed.url": "url",
};

/**
 * Tries a source with what is typed now, saved or not, as the Wire would
 * read it. Nothing is kept, so a wrong address costs nothing.
 */
export async function trySource(
  source: Source,
  values: Partial<Record<string, string>> = {}
): Promise<FeedTest & { problem: string | null }> {
  const { team: mine } = await requireOwner();
  const config = { ...(await feedConfig(mine.id)), source };
  try {
    for (const [key, value] of Object.entries(values)) {
      const field = isFieldKey(key) ? CONFIG_OF[key] : undefined;
      if (field && value?.trim()) {
        config[field] = checked(key as FieldKey, value) as never;
      }
    }
  } catch (e) {
    return {
      count: 0,
      error: null,
      from: "",
      problem: e instanceof Error ? e.message : "Check the settings.",
      sample: true,
      titles: [],
    };
  }
  return { ...(await asTest(source, config)), problem: null };
}

/** Saves what is typed and makes this the Wire's source, in one step. */
export async function chooseSource(
  source: Source,
  values: Partial<Record<string, string>> = {}
): Promise<FeedResult> {
  return await saveFeedSettings({ ...values, "feed.source": source });
}

export interface FeedStatus {
  count: number;
  error: string | null;
  from: string;
  /** The source actually read: the chosen one, or Automatic's pick. */
  inUse: Exclude<Source, "auto">;
  pushed: { count: number; last: string | null };
  sample: boolean;
  source: Source;
}

/** Where the Wire's stories come from now, for the page to show and poll. */
export async function feedStatus(): Promise<FeedStatus> {
  const { team: mine } = await requireOwner();
  const config = await feedConfig(mine.id);
  const [now, pushed] = await Promise.all([
    asTest(config.source, config),
    pushedSummary(mine.id),
  ]);
  return {
    count: now.count,
    error: now.error,
    from: now.from,
    inUse:
      config.source === "auto"
        ? (chosenConnector(config)?.key ?? "sample")
        : config.source,
    pushed,
    sample: now.sample,
    source: config.source,
  };
}

/**
 * A new secret for the team's story webhook. The old one stops working at
 * once. The secret is what tells the webhook which team stories are for.
 */
export async function makeInboundSecret(): Promise<FeedResult> {
  try {
    const { me, team: mine } = await requireOwner();
    const secret = newSecret("unruly_in");
    await saveTeamField(mine.id, "webhook.inboundSecret", secret, me.email);
    return done({ secret });
  } catch (e) {
    return failed(e);
  }
}

export async function clearPushedStories(): Promise<FeedResult> {
  try {
    const { team: mine } = await requireOwner();
    await clearPushed(mine.id);
    return done();
  } catch (e) {
    return failed(e);
  }
}
