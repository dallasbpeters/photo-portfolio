import { boolean, index, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/**
 * Better Auth's tables for client sign-in (api/_lib/clientAuth.ts), as Drizzle
 * reads them. Made by db/patches/068_client_auth.sql; nothing here makes DDL.
 *
 * Kept out of db/schema.ts, which is over the line ceiling. The keys are
 * Better Auth's model names and field names, as its Drizzle adapter looks
 * them up; the columns are its own quoted camelCase names.
 */

const stamp = (name: string) =>
  timestamp(name, { mode: "date", withTimezone: true });

export const clientAuthUser = pgTable("client_auth_user", {
  createdAt: stamp("createdAt").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("emailVerified").notNull(),
  id: text("id").primaryKey(),
  image: text("image"),
  name: text("name").notNull(),
  updatedAt: stamp("updatedAt").notNull(),
});

export const clientAuthSession = pgTable(
  "client_auth_session",
  {
    createdAt: stamp("createdAt").notNull(),
    expiresAt: stamp("expiresAt").notNull(),
    id: text("id").primaryKey(),
    ipAddress: text("ipAddress"),
    token: text("token").notNull().unique(),
    updatedAt: stamp("updatedAt").notNull(),
    userAgent: text("userAgent"),
    userId: text("userId")
      .notNull()
      .references(() => clientAuthUser.id, { onDelete: "cascade" }),
  },
  (table) => [index("client_auth_session_user").on(table.userId)]
);

export const clientAuthAccount = pgTable(
  "client_auth_account",
  {
    accessToken: text("accessToken"),
    accessTokenExpiresAt: stamp("accessTokenExpiresAt"),
    accountId: text("accountId").notNull(),
    createdAt: stamp("createdAt").notNull(),
    id: text("id").primaryKey(),
    idToken: text("idToken"),
    password: text("password"),
    providerId: text("providerId").notNull(),
    refreshToken: text("refreshToken"),
    refreshTokenExpiresAt: stamp("refreshTokenExpiresAt"),
    scope: text("scope"),
    updatedAt: stamp("updatedAt").notNull(),
    userId: text("userId")
      .notNull()
      .references(() => clientAuthUser.id, { onDelete: "cascade" }),
  },
  (table) => [index("client_auth_account_user").on(table.userId)]
);

export const clientAuthVerification = pgTable(
  "client_auth_verification",
  {
    createdAt: stamp("createdAt").notNull(),
    expiresAt: stamp("expiresAt").notNull(),
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    updatedAt: stamp("updatedAt").notNull(),
    value: text("value").notNull(),
  },
  (table) => [index("client_auth_verification_identifier").on(table.identifier)]
);

/** By Better Auth's model names, for its Drizzle adapter. */
export const clientAuthSchema = {
  client_auth_account: clientAuthAccount,
  client_auth_session: clientAuthSession,
  client_auth_user: clientAuthUser,
  client_auth_verification: clientAuthVerification,
};
