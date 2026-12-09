import {
  type AnyPgColumn,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

/**
 * The app's own database (Neon, through Vercel). Better Auth's four tables
 * by its own names and columns, then what the app keeps for each person:
 * their profile and their drafts. Stories are read from their source
 * through a connector (src/stories/connectors); only stories pushed to the
 * app's webhook are kept here. The feed's settings, set on the Admin page,
 * are kept here too, their secrets encrypted (lib/secretBox).
 */

const stamp = (name: string) =>
  timestamp(name, { mode: "date", withTimezone: true });

export const user = pgTable("user", {
  /** Blocked by an admin: they can't sign in until unblocked or it ends. */
  banExpires: stamp("ban_expires"),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  createdAt: stamp("created_at").notNull().defaultNow(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  id: text("id").primaryKey(),
  image: text("image"),
  name: text("name").notNull(),
  /** "admin" or "user" (Better Auth's admin plugin). */
  role: text("role").notNull().default("user"),
  /**
   * The team the person writes for: a paying customer. None until they
   * start a team or join one with an invite code. The team's owner is
   * team.ownerId, so there is one answer to "who owns this team".
   */
  teamId: text("team_id").references((): AnyPgColumn => team.id, {
    onDelete: "set null",
  }),
  updatedAt: stamp("updated_at").notNull().defaultNow(),
});

/**
 * A customer: the person who signed up and pays (the owner), and the
 * people they invite. Each team has its own plan and seats (subscription,
 * keyed by the team's id) and its own integrations.
 */
export const team = pgTable("team", {
  createdAt: stamp("created_at").notNull().defaultNow(),
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  ownerId: text("owner_id").references(() => user.id, {
    onDelete: "set null",
  }),
  /**
   * The team's own Slack app, behind its Add to Slack button. Never
   * shared: one app per team, so no team's app can reach another's Slack.
   * The secret is sealed (lib/secretBox).
   */
  slackClientId: text("slack_client_id"),
  slackClientSecret: text("slack_client_secret"),
});

/**
 * An owner's invitation to their team, for one email address. The email
 * carries the code; signing up with that address and code joins the team.
 */
export const invite = pgTable(
  "invite",
  {
    acceptedAt: stamp("accepted_at"),
    code: text("code").notNull().unique(),
    createdAt: stamp("created_at").notNull().defaultNow(),
    email: text("email").notNull(),
    expiresAt: stamp("expires_at").notNull(),
    id: text("id").primaryKey(),
    invitedBy: text("invited_by").notNull(),
    name: text("name").notNull().default(""),
    teamId: text("team_id")
      .notNull()
      .references(() => team.id, { onDelete: "cascade" }),
  },
  (table) => [index("invite_team").on(table.teamId)]
);

export const session = pgTable(
  "session",
  {
    createdAt: stamp("created_at").notNull().defaultNow(),
    expiresAt: stamp("expires_at").notNull(),
    id: text("id").primaryKey(),
    /** The admin who opened this session as someone else, if one did. */
    impersonatedBy: text("impersonated_by"),
    ipAddress: text("ip_address"),
    token: text("token").notNull().unique(),
    updatedAt: stamp("updated_at").notNull().defaultNow(),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_user").on(table.userId)]
);

export const account = pgTable(
  "account",
  {
    accessToken: text("access_token"),
    accessTokenExpiresAt: stamp("access_token_expires_at"),
    accountId: text("account_id").notNull(),
    createdAt: stamp("created_at").notNull().defaultNow(),
    id: text("id").primaryKey(),
    idToken: text("id_token"),
    password: text("password"),
    providerId: text("provider_id").notNull(),
    refreshToken: text("refresh_token"),
    refreshTokenExpiresAt: stamp("refresh_token_expires_at"),
    scope: text("scope"),
    updatedAt: stamp("updated_at").notNull().defaultNow(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("account_user").on(table.userId)]
);

export const verification = pgTable(
  "verification",
  {
    createdAt: stamp("created_at").notNull().defaultNow(),
    expiresAt: stamp("expires_at").notNull(),
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    updatedAt: stamp("updated_at").notNull().defaultNow(),
    value: text("value").notNull(),
  },
  (table) => [index("verification_identifier").on(table.identifier)]
);

/** One person's settings: who they are on LinkedIn, topics, voice, rules. */
export const profile = pgTable("profile", {
  delivery: text("delivery").notNull().default("email"),
  deliveryTime: text("delivery_time").notNull().default("07:00"),
  /** The person's own news feeds (RSS, Atom, a Substack's /feed), on top of
   * the company's source: only they see these stories. */
  feeds: jsonb("feeds").$type<string[]>().notNull().default([]),
  /** Words that must never appear in a post. */
  never: jsonb("never").$type<string[]>().notNull().default([]),
  /**
   * The author's regular posting times (drafts/calendar.ts PostSlot): the
   * queue "Add to queue" fills, as Buffer has it.
   */
  postSlots: jsonb("post_slots")
    .$type<{ day: number; time: string }[]>()
    .notNull()
    .default([]),
  role: text("role").notNull().default(""),
  topics: jsonb("topics").$type<string[]>().notNull().default([]),
  updatedAt: stamp("updated_at").notNull().defaultNow(),
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  voiceSamples: text("voice_samples").notNull().default(""),
  /**
   * The author's own Zernio profile, made the first time they connect
   * LinkedIn: their connected account lives there, and posts go out
   * through it.
   */
  zernioProfileId: text("zernio_profile_id"),
});

/** A post on its way: written from one story, then reviewed and posted. */
export const draft = pgTable(
  "draft",
  {
    angle: text("angle").notNull(),
    createdAt: stamp("created_at").notNull().defaultNow(),
    id: text("id").primaryKey(),
    /** Why sending it through Zernio failed, until it is tried again. */
    postError: text("post_error"),
    postedAt: stamp("posted_at"),
    /**
     * When the author last opened LinkedIn or Substack to post it, and
     * which: the app asks "did it go out?" until they answer.
     */
    postOpenedAt: stamp("post_opened_at"),
    postOpenedOn: text("post_opened_on"),
    /** The post itself, once out: its link on LinkedIn or Substack. */
    postUrl: text("post_url"),
    /** Zernio's id for the post, once sent or scheduled through it. */
    providerPostId: text("provider_post_id"),
    /** When it is set to go out on its own (status "scheduled"). */
    scheduledFor: stamp("scheduled_for"),
    /** draft, in-review, scheduled or posted. */
    status: text("status").notNull().default("draft"),
    storyId: text("story_id").notNull(),
    /** Kept, so the draft still says where it came from after the feed moves on. */
    storyTitle: text("story_title").notNull(),
    /** Plain text, as LinkedIn takes it. */
    text: text("text").notNull(),
    updatedAt: stamp("updated_at").notNull().defaultNow(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("draft_user").on(table.userId, table.updatedAt)]
);

/** One setting from the Admin page. A secret one is stored encrypted. */
export const setting = pgTable("setting", {
  key: text("key").primaryKey(),
  secret: boolean("secret").notNull().default(false),
  updatedAt: stamp("updated_at").notNull().defaultNow(),
  updatedBy: text("updated_by"),
  value: text("value").notNull(),
});

/**
 * A story another system pushed to a team's webhook, as it was sent. The
 * same article id may be pushed to two teams, so a story is its team's.
 */
export const pushedStory = pgTable(
  "pushed_story",
  {
    id: text("id").notNull(),
    raw: jsonb("raw").notNull(),
    receivedAt: stamp("received_at").notNull().defaultNow(),
    teamId: text("team_id")
      .notNull()
      .references(() => team.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.teamId, table.id] }),
    index("pushed_story_received").on(table.teamId, table.receivedAt),
  ]
);

/**
 * One of a team's own settings: where its stories come from (its feed, its
 * database, its webhook's secret). A secret one is stored sealed. Never
 * shared: each team is its own customer.
 */
export const teamSetting = pgTable(
  "team_setting",
  {
    key: text("key").notNull(),
    secret: boolean("secret").notNull().default(false),
    teamId: text("team_id")
      .notNull()
      .references(() => team.id, { onDelete: "cascade" }),
    updatedAt: stamp("updated_at").notNull().defaultNow(),
    updatedBy: text("updated_by"),
    value: text("value").notNull(),
  },
  (table) => [primaryKey({ columns: [table.teamId, table.key] })]
);

/**
 * Somewhere the app tells when something happens: a post sent, a person
 * added. It belongs to one person (userId: their own posts), to one team
 * (teamId: everything its members do, set by the owner), or, with neither,
 * to the whole site (set by an admin). `kind` says how: "slack" and "teams" post a
 * readable message to a channel, their address kept sealed in `secret`
 * (the address is the secret) and shown shortened in `url`; "webhook"
 * POSTs signed JSON to `url`, signed with the sealed `secret`.
 */
export const webhook = pgTable("webhook", {
  active: boolean("active").notNull().default(true),
  createdAt: stamp("created_at").notNull().defaultNow(),
  events: jsonb("events").$type<string[]>().notNull().default([]),
  id: text("id").primaryKey(),
  kind: text("kind").notNull().default("webhook"),
  lastAt: stamp("last_at"),
  /** The last answer: an HTTP status, or why it could not be sent. */
  lastResult: text("last_result"),
  /** What the admin calls it: "#marketing", "Zapier: posts to Notion". */
  name: text("name"),
  /** Signs each delivery (HMAC-SHA256), encrypted like any other secret. */
  secret: text("secret").notNull(),
  /** The team it belongs to, when the owner set it for the team. */
  teamId: text("team_id").references(() => team.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  /** The person it belongs to, when they set it for their own posts. */
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
});

/**
 * A team's Stripe subscription, as Stripe last told the app (its webhook):
 * one row per team, its id the team's id. Seats follow the team's members.
 */
export const subscription = pgTable("subscription", {
  cancelAt: stamp("cancel_at"),
  customerId: text("customer_id"),
  id: text("id").primaryKey(),
  itemId: text("item_id"),
  periodEnd: stamp("period_end"),
  seatCents: integer("seat_cents"),
  seats: integer("seats").notNull().default(0),
  /** Stripe's status: trialing, active, past_due, canceled, … */
  status: text("status").notNull().default("none"),
  stripeId: text("stripe_id"),
  trialEnd: stamp("trial_end"),
  updatedAt: stamp("updated_at").notNull().defaultNow(),
});

/**
 * The Claude connector's sign-in (OAuth 2.1, lib/oauth). A client is an
 * app that registered itself (Claude, Claude Desktop) with where it may
 * be sent back. Codes and tokens are kept only as SHA-256 hashes, so the
 * database never holds one that works.
 */
export const oauthClient = pgTable("oauth_client", {
  createdAt: stamp("created_at").notNull().defaultNow(),
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  redirectUris: jsonb("redirect_uris").$type<string[]>().notNull(),
});

/** A one-time code from the consent page, swapped for tokens once. */
export const oauthCode = pgTable("oauth_code", {
  challenge: text("challenge").notNull(),
  clientId: text("client_id")
    .notNull()
    .references(() => oauthClient.id, { onDelete: "cascade" }),
  expiresAt: stamp("expires_at").notNull(),
  hash: text("hash").primaryKey(),
  redirectUri: text("redirect_uri").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

/** An access token (an hour) or a refresh token (30 days), as a hash. */
export const oauthToken = pgTable(
  "oauth_token",
  {
    clientId: text("client_id")
      .notNull()
      .references(() => oauthClient.id, { onDelete: "cascade" }),
    createdAt: stamp("created_at").notNull().defaultNow(),
    expiresAt: stamp("expires_at").notNull(),
    hash: text("hash").primaryKey(),
    /** "access" or "refresh". */
    kind: text("kind").notNull(),
    lastUsedAt: stamp("last_used_at"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("oauth_token_user").on(table.userId)]
);

export type DraftRow = typeof draft.$inferSelect;
export type ProfileRow = typeof profile.$inferSelect;

/** Every table, for Drizzle's query builder and Better Auth's adapter. */
export const schema = {
  account,
  draft,
  invite,
  oauthClient,
  oauthCode,
  oauthToken,
  profile,
  pushedStory,
  session,
  setting,
  subscription,
  team,
  teamSetting,
  user,
  verification,
  webhook,
};
