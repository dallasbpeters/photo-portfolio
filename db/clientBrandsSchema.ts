import {
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * The tables behind a brand shared with its clients, as Drizzle reads them.
 * Made by db/patches/072_client_brands.sql, 073_brand_deck_copies.sql and
 * 075_brand_client_tools.sql; nothing here makes DDL.
 */

const stamp = (name: string) =>
  timestamp(name, { mode: "date", withTimezone: true });

export const brandMembers = pgTable(
  "brand_members",
  {
    createdAt: stamp("created_at").defaultNow().notNull(),
    kitId: uuid("kit_id").notNull(),
    /** This client's own picture tools; null follows the brand (patch 074). */
    tools: jsonb("tools"),
    userId: uuid("user_id").notNull(),
  },
  (table) => [primaryKey({ columns: [table.kitId, table.userId] })]
);

/** The picture tools a brand's clients may use; no row is all (patch 075). */
export const brandClientTools = pgTable("brand_client_tools", {
  kitId: uuid("kit_id").primaryKey().notNull(),
  tools: jsonb("tools"),
});

export const brandDecks = pgTable("brand_decks", {
  boardId: uuid("board_id").notNull(),
  createdAt: stamp("created_at").defaultNow().notNull(),
  frameId: uuid("frame_id"),
  id: uuid("id").defaultRandom().primaryKey(),
  /** What the board designs: slides, a card or a letterhead (patch 073). */
  kind: text("kind").default("slides").notNull(),
  kitId: uuid("kit_id").notNull(),
  name: text("name").notNull(),
  pairedDeckId: uuid("paired_deck_id"),
});

/** One client's words for a design, by text layer (patch 073). */
export const brandDeckCopies = pgTable("brand_deck_copies", {
  createdAt: stamp("created_at").defaultNow().notNull(),
  createdBy: uuid("created_by"),
  deckId: uuid("deck_id").notNull(),
  id: uuid("id").defaultRandom().primaryKey(),
  kitId: uuid("kit_id").notNull(),
  name: text("name").notNull(),
  /** The copy's own text elements (db/patches/088); null: none yet. */
  texts: jsonb("texts"),
  updatedAt: stamp("updated_at").defaultNow().notNull(),
  words: jsonb("words").notNull(),
});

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
