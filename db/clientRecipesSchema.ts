import {
  boolean,
  date,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * The tables behind recipes a client may run, as Drizzle reads them. Made by
 * db/patches/071_client_recipes.sql (and 065 for collection_members); nothing
 * here makes DDL. Kept out of db/schema.ts, which is over the line ceiling.
 */

const stamp = (name: string) =>
  timestamp(name, { mode: "date", withTimezone: true });

export const clientRecipes = pgTable("client_recipes", {
  fields: jsonb("fields").notNull(),
  monthlyLimit: integer("monthly_limit").notNull(),
  recipeId: uuid("recipe_id").primaryKey(),
  recipeVersionId: uuid("recipe_version_id").notNull(),
  updatedAt: stamp("updated_at").defaultNow().notNull(),
});

export const recipeMembers = pgTable(
  "recipe_members",
  {
    createdAt: stamp("created_at").defaultNow().notNull(),
    recipeId: uuid("recipe_id").notNull(),
    userId: uuid("user_id").notNull(),
  },
  (table) => [primaryKey({ columns: [table.recipeId, table.userId] })]
);

export const recipeRuns = pgTable("recipe_runs", {
  busyUntil: stamp("busy_until"),
  createdAt: stamp("created_at").defaultNow().notNull(),
  error: text("error"),
  errorDetail: text("error_detail"),
  fields: jsonb("fields").notNull(),
  id: uuid("id").defaultRandom().primaryKey(),
  inputs: jsonb("inputs").notNull(),
  nodes: jsonb("nodes").default({}).notNull(),
  recipeId: uuid("recipe_id").notNull(),
  recipeVersionId: uuid("recipe_version_id").notNull(),
  status: text("status").default("running").notNull(),
  updatedAt: stamp("updated_at").defaultNow().notNull(),
  userId: uuid("user_id").notNull(),
});

export const recipeUsage = pgTable(
  "recipe_usage",
  {
    month: date("month", { mode: "string" }).notNull(),
    recipeId: uuid("recipe_id").notNull(),
    used: integer("used").default(0).notNull(),
    userId: uuid("user_id").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.recipeId, table.userId, table.month] }),
  ]
);

export const collectionMembers = pgTable(
  "collection_members",
  {
    canUpload: boolean("can_upload").default(false).notNull(),
    collectionId: uuid("collection_id").notNull(),
    createdAt: stamp("created_at").defaultNow().notNull(),
    userId: uuid("user_id").notNull(),
  },
  (table) => [primaryKey({ columns: [table.collectionId, table.userId] })]
);
