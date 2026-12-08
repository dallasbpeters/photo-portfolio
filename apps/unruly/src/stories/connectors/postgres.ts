import "server-only";
import postgres from "postgres";
import { storiesFrom } from "../model";
import type { StoryConnector } from "./types";

/**
 * A Postgres database read directly: any Postgres, given its connection
 * link (a read-only login). The Admin page picks the table or view and the
 * column that says how new a row is (or STORIES_DATABASE_URL,
 * STORIES_TABLE and STORIES_ORDER_BY). Every row is read by its column
 * names, as a feed's fields are (model.ts storyFrom). It only ever selects.
 */

const NAME = /^[a-z_][a-z0-9_]{0,62}(\.[a-z_][a-z0-9_]{0,62})?$/i;
const LIMIT = 200;

export const identifier = (value: string | undefined, fallback: string) => {
  const name = value?.trim() || fallback;
  if (!NAME.test(name)) {
    throw new Error(`Not a table or column name: ${name}`);
  }
  return name;
};

/** One short-lived, read-only connection; always closed after. */
export const withDatabase = async <T>(
  url: string,
  work: (sql: postgres.Sql) => Promise<T>
): Promise<T> => {
  const sql = postgres(url, {
    connect_timeout: 10,
    idle_timeout: 5,
    max: 1,
    prepare: false,
    ssl: url.includes("sslmode=disable") ? false : "prefer",
  });
  try {
    await sql`set session characteristics as transaction read only`;
    return await work(sql);
  } finally {
    await sql.end({ timeout: 2 });
  }
};

export const readRows = (
  url: string,
  table: string,
  orderBy: string,
  limit = LIMIT
) =>
  withDatabase(url, async (sql) => {
    const [schema, name] = table.includes(".")
      ? table.split(".")
      : [null, table];
    const from = schema ? sql(`${schema}.${name}`) : sql(name as string);
    const rows =
      await sql`select * from ${from} order by ${sql(orderBy)} desc nulls last limit ${limit}`;
    return [...rows];
  });

export const postgresConnector: StoryConnector = {
  configured: (config) => Boolean(config.databaseUrl),
  key: "database",
  load: async (config) =>
    storiesFrom(
      await readRows(
        config.databaseUrl,
        identifier(config.table, "stories"),
        identifier(config.orderBy, "created_at")
      )
    ),
  name: "the story database",
};
