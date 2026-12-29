import {
  boolean,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * The tables behind client feedback from other websites, as Drizzle reads
 * them. Made by db/patches/064_asset_comments.sql and 085_web_feedback.sql;
 * nothing here makes DDL.
 */

const stamp = (name: string) =>
  timestamp(name, { mode: "date", withTimezone: true });

export const feedbackProjects = pgTable("feedback_projects", {
  createdAt: stamp("created_at").defaultNow().notNull(),
  framer: boolean().default(true).notNull(),
  id: uuid().defaultRandom().primaryKey().notNull(),
  key: text().notNull(),
  kitId: uuid("kit_id"),
  name: text().notNull(),
  origins: text().array().default([]).notNull(),
});

export const assetComments = pgTable("asset_comments", {
  at: real(),
  author: text().notNull(),
  authorId: uuid("author_id"),
  body: text().notNull(),
  createdAt: stamp("created_at").defaultNow().notNull(),
  id: uuid().defaultRandom().primaryKey().notNull(),
  kind: text(),
  pageTitle: text("page_title"),
  parentId: uuid("parent_id"),
  projectId: uuid("project_id"),
  resolved: boolean().default(false).notNull(),
  resolvedAt: stamp("resolved_at"),
  screenshotUrl: text("screenshot_url"),
  selector: text(),
  url: text().notNull(),
  view: jsonb(),
  x: real(),
  y: real(),
});
