import {
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * The tables behind a brand shared with its clients, as Drizzle reads them.
 * Made by db/patches/072_client_brands.sql; nothing here makes DDL.
 */

const stamp = (name: string) =>
  timestamp(name, { mode: "date", withTimezone: true });

export const brandMembers = pgTable(
  "brand_members",
  {
    createdAt: stamp("created_at").defaultNow().notNull(),
    kitId: uuid("kit_id").notNull(),
    userId: uuid("user_id").notNull(),
  },
  (table) => [primaryKey({ columns: [table.kitId, table.userId] })]
);

export const brandDecks = pgTable(
  "brand_decks",
  {
    boardId: uuid("board_id").notNull(),
    createdAt: stamp("created_at").defaultNow().notNull(),
    id: uuid("id").defaultRandom().primaryKey(),
    kitId: uuid("kit_id").notNull(),
    name: text("name").notNull(),
  },
  (table) => [unique().on(table.kitId, table.boardId)]
);

export const brandStationery = pgTable("brand_stationery", {
  createdAt: stamp("created_at").defaultNow().notNull(),
  createdBy: uuid("created_by"),
  id: uuid("id").defaultRandom().primaryKey(),
  kind: text("kind").notNull(),
  kitId: uuid("kit_id").notNull(),
  name: text("name").notNull(),
  sides: jsonb("sides").notNull(),
  updatedAt: stamp("updated_at").defaultNow().notNull(),
});
