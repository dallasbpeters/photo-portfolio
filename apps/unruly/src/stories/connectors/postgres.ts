import "server-only";
import { neon } from "@neondatabase/serverless";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { storiesFrom } from "../model";
import type { StoryConnector } from "./types";

/**
 * A Postgres database read directly, through Drizzle: Mitch's, once he
 * gives a read-only login. STORIES_DATABASE_URL is the address,
 * STORIES_TABLE the table or view (stories by default) and
 * STORIES_ORDER_BY the column that says how new a row is. Every row is
 * read by its column names, as a feed's fields are (model.ts storyFrom),
 * so a view that names its columns title, summary, url and so on needs
 * nothing more. It only ever selects.
 */

const NAME = /^[a-z_][a-z0-9_]{0,62}(\.[a-z_][a-z0-9_]{0,62})?$/i;
const LIMIT = 200;

const identifier = (value: string | undefined, fallback: string) => {
  const name = value?.trim() || fallback;
  if (!NAME.test(name)) {
    throw new Error(`Not a table or column name: ${name}`);
  }
  return sql.identifier(name);
};

export const postgresConnector: StoryConnector = {
  configured: () => Boolean(process.env.STORIES_DATABASE_URL),
  load: async () => {
    const read = drizzle(neon(process.env.STORIES_DATABASE_URL ?? ""));
    const table = identifier(process.env.STORIES_TABLE, "stories");
    const order = identifier(process.env.STORIES_ORDER_BY, "created_at");
    const result = await read.execute(
      sql`select * from ${table} order by ${order} desc limit ${LIMIT}`
    );
    return storiesFrom(result.rows);
  },
  name: "the story database",
};
