import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { setting, teamSetting } from "@/db/schema";
import { cleanPricing, type Pricing } from "./pricing";
import { open, sameSecret, seal } from "./secretBox";

/**
 * Settings. The site's own (billing) are set by an admin on Billing, read
 * from the database first and from their environment variable when not
 * set there. A team's own (its story feed) are set by its owner on Feed,
 * and are only ever the team's: no environment value, nothing shared.
 */

export const SOURCES = [
  "auto",
  "database",
  "feed",
  "webhook",
  "sample",
] as const;
export type Source = (typeof SOURCES)[number];

/** The site's settings: their environment variable, and if secret. */
export const FIELDS = {
  "billing.pricing": { env: "UNRULY_PRICING_JSON", secret: false },
  "billing.stripeKey": { env: "STRIPE_SECRET_KEY", secret: true },
  "billing.stripeWebhookSecret": { env: "STRIPE_WEBHOOK_SECRET", secret: true },
} as const;

export type FieldKey = keyof typeof FIELDS;
export const FIELD_KEYS = Object.keys(FIELDS) as FieldKey[];

/** A team's own settings: where its stories come from. */
export const TEAM_FIELDS = {
  "feed.databaseUrl": { secret: true },
  "feed.orderBy": { secret: false },
  "feed.source": { secret: false },
  "feed.table": { secret: false },
  "feed.token": { secret: true },
  "feed.url": { secret: false },
  "webhook.inboundSecret": { secret: true },
} as const;

export type TeamFieldKey = keyof typeof TEAM_FIELDS;
export const TEAM_FIELD_KEYS = Object.keys(TEAM_FIELDS) as TeamFieldKey[];

export interface FeedConfig {
  databaseUrl: string;
  inboundSecret: string;
  orderBy: string;
  source: Source;
  table: string;
  /** The team whose feed this is; null reads only the sample stories. */
  teamId: string | null;
  token: string;
  url: string;
}

/** Where a value came from, for the Admin page. Secrets are never shown. */
export interface FieldState {
  from: "admin" | "env" | "unset";
  /** For a secret: its last four characters, to tell one from another. */
  hint: string | null;
  updatedAt: string | null;
  /** The value itself, for a plain setting; null for a secret. */
  value: string | null;
}

/**
 * The settings kept here. If they can't be read (the table not made yet,
 * the database away), the environment values apply and the Wire still
 * works; the error is logged.
 */
const stored = async (keys: readonly FieldKey[]) => {
  try {
    const rows = await db()
      .select()
      .from(setting)
      .where(inArray(setting.key, [...keys]));
    return new Map(rows.map((r) => [r.key, r]));
  } catch (e) {
    console.error("Settings not read; using the environment:", e);
    return new Map<string, typeof setting.$inferSelect>();
  }
};

const readable = (row: { secret: boolean; value: string }) => {
  if (!row.secret) {
    return row.value;
  }
  try {
    return open(row.value);
  } catch {
    // Sealed with another key: treated as not set, so the page asks again.
    return "";
  }
};

const valuesOf = async () => {
  const rows = await stored(FIELD_KEYS);
  const values = {} as Record<
    FieldKey,
    { from: FieldState["from"]; value: string }
  >;
  for (const key of FIELD_KEYS) {
    const row = rows.get(key);
    const own = row ? readable(row) : "";
    const env = process.env[FIELDS[key].env] ?? "";
    values[key] = own
      ? { from: "admin", value: own }
      : { from: env ? "env" : "unset", value: env };
  }
  return { rows, values };
};

const sourceOf = (value: string): Source =>
  (SOURCES as readonly string[]).includes(value) ? (value as Source) : "auto";

const teamRows = async (teamId: string) => {
  const rows = await db()
    .select()
    .from(teamSetting)
    .where(eq(teamSetting.teamId, teamId));
  return new Map(rows.map((r) => [r.key, r]));
};

const teamValue = (
  rows: Map<string, typeof teamSetting.$inferSelect>,
  key: TeamFieldKey
) => {
  const row = rows.get(key);
  return row ? readable(row) : "";
};

/** A team's story feed. No team: nothing set, so the sample stories. */
export const feedConfig = async (
  teamId: string | null
): Promise<FeedConfig> => {
  const rows = teamId ? await teamRows(teamId) : new Map();
  return {
    databaseUrl: teamValue(rows, "feed.databaseUrl"),
    inboundSecret: teamValue(rows, "webhook.inboundSecret"),
    orderBy: teamValue(rows, "feed.orderBy"),
    source: sourceOf(teamValue(rows, "feed.source")),
    table: teamValue(rows, "feed.table"),
    teamId,
    token: teamValue(rows, "feed.token"),
    url: teamValue(rows, "feed.url"),
  };
};

/** A team's settings as its Feed page shows them. Secrets never shown. */
export const teamFieldStates = async (
  teamId: string
): Promise<Record<TeamFieldKey, FieldState>> => {
  const rows = await teamRows(teamId);
  const states = {} as Record<TeamFieldKey, FieldState>;
  for (const key of TEAM_FIELD_KEYS) {
    const value = teamValue(rows, key);
    const { secret } = TEAM_FIELDS[key];
    states[key] = {
      from: value ? "admin" : "unset",
      hint: secret && value ? `…${value.slice(-4)}` : null,
      updatedAt: rows.get(key)?.updatedAt.toISOString() ?? null,
      value: secret ? null : value,
    };
  }
  return states;
};

/** Saves one of a team's settings; an empty value removes it. */
export const saveTeamField = async (
  teamId: string,
  key: TeamFieldKey,
  value: string,
  by: string
) => {
  const clean = value.trim();
  if (!clean) {
    await db()
      .delete(teamSetting)
      .where(and(eq(teamSetting.teamId, teamId), eq(teamSetting.key, key)));
    return;
  }
  const { secret } = TEAM_FIELDS[key];
  const row = {
    secret,
    updatedAt: new Date(),
    updatedBy: by,
    value: secret ? seal(clean) : clean,
  };
  await db()
    .insert(teamSetting)
    .values({ ...row, key, teamId })
    .onConflictDoUpdate({
      set: row,
      target: [teamSetting.teamId, teamSetting.key],
    });
};

/**
 * The team a story webhook secret belongs to, or null. Each team has its
 * own secret, so the one address serves every team. Secrets are sealed
 * with a fresh IV each, so each is opened and compared in constant time.
 */
export const teamForInboundSecret = async (
  given: string
): Promise<string | null> => {
  if (!given) {
    return null;
  }
  const rows = await db()
    .select()
    .from(teamSetting)
    .where(eq(teamSetting.key, "webhook.inboundSecret"));
  for (const row of rows) {
    const secret = readable(row);
    if (secret && sameSecret(given, secret)) {
      return row.teamId;
    }
  }
  return null;
};

export const fieldStates = async (): Promise<Record<FieldKey, FieldState>> => {
  const { rows, values } = await valuesOf();
  const states = {} as Record<FieldKey, FieldState>;
  for (const key of FIELD_KEYS) {
    const { from, value } = values[key];
    const { secret } = FIELDS[key];
    states[key] = {
      from,
      hint: secret && value ? `…${value.slice(-4)}` : null,
      updatedAt: rows.get(key)?.updatedAt.toISOString() ?? null,
      value: secret ? null : value,
    };
  }
  return states;
};

/** Saves one setting; an empty value removes it, so the env one applies. */
export const saveField = async (key: FieldKey, value: string, by: string) => {
  const clean = value.trim();
  if (!clean) {
    await db().delete(setting).where(eq(setting.key, key));
    return;
  }
  const { secret } = FIELDS[key];
  const row = {
    secret,
    updatedAt: new Date(),
    updatedBy: by,
    value: secret ? seal(clean) : clean,
  };
  await db()
    .insert(setting)
    .values({ ...row, key })
    .onConflictDoUpdate({ set: row, target: setting.key });
};

export interface BillingConfig {
  pricing: Pricing;
  stripeKey: string;
  webhookSecret: string;
}

const parsed = (json: string): unknown => {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
};

export const billingConfig = async (): Promise<BillingConfig> => {
  const { values } = await valuesOf();
  return {
    pricing: cleanPricing(parsed(values["billing.pricing"].value)),
    stripeKey: values["billing.stripeKey"].value,
    webhookSecret: values["billing.stripeWebhookSecret"].value,
  };
};
