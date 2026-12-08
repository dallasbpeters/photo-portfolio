import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { setting } from "@/db/schema";
import { cleanPricing, type Pricing } from "./pricing";
import { open, seal } from "./secretBox";

/**
 * The feed's settings, as the Admin page sets them. Each one is read from
 * the database first, and from its environment variable when the admin
 * hasn't set it — so a setting made in Vercel still works, and the page
 * says which one is in use.
 */

export const SOURCES = [
  "auto",
  "database",
  "feed",
  "webhook",
  "sample",
] as const;
export type Source = (typeof SOURCES)[number];

/** Each setting: its environment variable, and whether it is a secret. */
export const FIELDS = {
  "billing.pricing": { env: "UNRULY_PRICING_JSON", secret: false },
  "billing.stripeKey": { env: "STRIPE_SECRET_KEY", secret: true },
  "billing.stripeWebhookSecret": { env: "STRIPE_WEBHOOK_SECRET", secret: true },
  "feed.databaseUrl": { env: "STORIES_DATABASE_URL", secret: true },
  "feed.orderBy": { env: "STORIES_ORDER_BY", secret: false },
  "feed.source": { env: "STORIES_SOURCE", secret: false },
  "feed.table": { env: "STORIES_TABLE", secret: false },
  "feed.token": { env: "STORIES_TOKEN", secret: true },
  "feed.url": { env: "STORIES_URL", secret: false },
  "slack.clientId": { env: "SLACK_CLIENT_ID", secret: false },
  "slack.clientSecret": { env: "SLACK_CLIENT_SECRET", secret: true },
  "webhook.inboundSecret": { env: "STORIES_WEBHOOK_SECRET", secret: true },
} as const;

export type FieldKey = keyof typeof FIELDS;
export const FIELD_KEYS = Object.keys(FIELDS) as FieldKey[];

export interface FeedConfig {
  databaseUrl: string;
  inboundSecret: string;
  orderBy: string;
  source: Source;
  table: string;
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

export const feedConfig = async (): Promise<FeedConfig> => {
  const { values } = await valuesOf();
  return {
    databaseUrl: values["feed.databaseUrl"].value,
    inboundSecret: values["webhook.inboundSecret"].value,
    orderBy: values["feed.orderBy"].value,
    source: sourceOf(values["feed.source"].value),
    table: values["feed.table"].value,
    token: values["feed.token"].value,
    url: values["feed.url"].value,
  };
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

export interface SlackAppConfig {
  clientId: string;
  clientSecret: string;
}

/** The Slack app "Add to Slack" signs in with (lib/slackApp.ts). */
export const slackAppConfig = async (): Promise<SlackAppConfig> => {
  const { values } = await valuesOf();
  return {
    clientId: values["slack.clientId"].value,
    clientSecret: values["slack.clientSecret"].value,
  };
};
