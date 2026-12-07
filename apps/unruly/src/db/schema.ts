import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

/**
 * The app's own database (Neon, through Vercel). Better Auth's four tables
 * by its own names and columns, then what the app keeps for each person:
 * their profile and their drafts. Stories are not stored here; they are
 * read from their source through a connector (src/stories/connectors).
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
  updatedAt: stamp("updated_at").notNull().defaultNow(),
});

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
  /** Words that must never appear in a post. */
  never: jsonb("never").$type<string[]>().notNull().default([]),
  role: text("role").notNull().default(""),
  topics: jsonb("topics").$type<string[]>().notNull().default([]),
  updatedAt: stamp("updated_at").notNull().defaultNow(),
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  voiceSamples: text("voice_samples").notNull().default(""),
});

/** A post on its way: written from one story, then reviewed and posted. */
export const draft = pgTable(
  "draft",
  {
    angle: text("angle").notNull(),
    createdAt: stamp("created_at").notNull().defaultNow(),
    id: text("id").primaryKey(),
    postedAt: stamp("posted_at"),
    /** draft, in-review or posted. */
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

export type DraftRow = typeof draft.$inferSelect;
export type ProfileRow = typeof profile.$inferSelect;

/** Every table, for Drizzle's query builder and Better Auth's adapter. */
export const schema = { account, draft, profile, session, user, verification };
