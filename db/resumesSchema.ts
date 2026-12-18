import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * The resumes table, as Drizzle reads it. Made by
 * db/patches/076_resumes.sql; nothing here makes DDL. Kept out of
 * db/schema.ts, which is over the line ceiling.
 */

const stamp = (name: string) =>
  timestamp(name, { mode: "date", withTimezone: true });

export const resumes = pgTable("resumes", {
  content: jsonb("content").notNull(),
  createdAt: stamp("created_at").defaultNow().notNull(),
  design: jsonb("design").notNull(),
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  status: text("status").default("draft").notNull(),
  title: text("title").notNull(),
  updatedAt: stamp("updated_at").defaultNow().notNull(),
});
