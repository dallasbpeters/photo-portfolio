"use server";
import { feedConfig } from "@/lib/settings";
import { requireOwner } from "@/lib/team";
import { readRows, withDatabase } from "@/stories/connectors/postgres";
import { storiesFrom } from "@/stories/model";

/**
 * The database wizard on the Feed page: connect with one link, pick a table
 * from the database's own list, and see what the app would read from it —
 * which columns hold the title, the text and the link, which says how new a
 * row is, and the newest three stories. Read only; nothing is saved here.
 * Blank `url` means the link already saved.
 */

const POSTGRES = /^postgres(ql)?:\/\//i;
const LOGIN_REFUSED = /password authentication failed|role .* does not exist/i;
const UNREACHABLE = /ENOTFOUND|getaddrinfo|ECONNREFUSED|timeout|ETIMEDOUT/i;
const MISSING = /does not exist/i;
const NO_ACCESS = /permission denied/i;
const DATE_TYPE = /timestamp|date/i;

const NEWEST = [
  "published_at",
  "publishedat",
  "published",
  "created_at",
  "createdat",
  "date",
  "updated_at",
  "ts",
];
const FIELDS = {
  link: ["url", "link", "full_text", "fulltext"],
  text: ["summary", "description", "take", "body", "text"],
  title: ["title", "headline", "name"],
};

export interface DatabaseTables {
  host: string | null;
  problem: string | null;
  tables: { kind: "table" | "view"; name: string }[];
}

export interface TableLook {
  dates: string[];
  fields: { link: string | null; text: string | null; title: string | null };
  newest: string | null;
  problem: string | null;
  titles: string[];
}

/** What went wrong, in words a non-engineer can act on. */
const plainly = (e: unknown): string => {
  const message = e instanceof Error ? e.message : String(e);
  if (LOGIN_REFUSED.test(message)) {
    return "The database refused the login. Check the user name and password in the link.";
  }
  if (UNREACHABLE.test(message)) {
    return "The database couldn't be reached. Check the address, and that it accepts outside connections.";
  }
  if (MISSING.test(message)) {
    return "That database or table doesn't exist. Check the name at the end of the link.";
  }
  if (NO_ACCESS.test(message)) {
    return "The login can't read that table. Ask for read access to it.";
  }
  return message;
};

const linkFor = async (url: string, teamId: string) => {
  const link = url.trim() || (await feedConfig(teamId)).databaseUrl;
  if (!link) {
    throw new Error("Paste the connection link first.");
  }
  if (!POSTGRES.test(link)) {
    throw new Error(
      "A connection link starts with postgresql:// (ask whoever runs the database for a read-only one)."
    );
  }
  return link;
};

const hostOf = (url: string) => {
  try {
    const u = new URL(url.replace(POSTGRES, "http://"));
    return `${u.hostname}${u.pathname}`;
  } catch {
    return null;
  }
};

export async function listTables(url: string): Promise<DatabaseTables> {
  const { team: mine } = await requireOwner();
  try {
    const link = await linkFor(url, mine.id);
    const rows = await withDatabase(
      link,
      (sql) => sql<{ kind: string; schema: string; name: string }[]>`
        select table_schema as schema, table_name as name, table_type as kind
        from information_schema.tables
        where table_schema not in ('pg_catalog', 'information_schema')
        order by (table_schema = 'public') desc, table_name
        limit 300`
    );
    return {
      host: hostOf(link),
      problem: rows.length ? null : "That login can't see any tables.",
      tables: rows.map((r) => ({
        kind: r.kind === "VIEW" ? "view" : "table",
        name: r.schema === "public" ? r.name : `${r.schema}.${r.name}`,
      })),
    };
  } catch (e) {
    return { host: null, problem: plainly(e), tables: [] };
  }
}

const first = (names: string[], wanted: string[]) =>
  wanted.find((w) => names.includes(w)) ?? null;

export async function lookAtTable(
  url: string,
  table: string,
  newest?: string
): Promise<TableLook> {
  const { team: mine } = await requireOwner();
  const empty = {
    dates: [],
    fields: { link: null, text: null, title: null },
    newest: null,
    titles: [],
  };
  try {
    const link = await linkFor(url, mine.id);
    const [schema, name] = table.includes(".")
      ? table.split(".")
      : ["public", table];
    const columns = await withDatabase(
      link,
      (sql) => sql<{ name: string; type: string }[]>`
        select column_name as name, data_type as type
        from information_schema.columns
        where table_schema = ${schema ?? "public"} and table_name = ${name ?? ""}
        order by ordinal_position`
    );
    const names = columns.map((c) => c.name.toLowerCase());
    const dates = columns
      .filter((c) => DATE_TYPE.test(c.type))
      .map((c) => c.name);
    const fields = {
      link: first(names, FIELDS.link),
      text: first(names, FIELDS.text),
      title: first(names, FIELDS.title),
    };
    if (!fields.title) {
      return {
        ...empty,
        dates,
        problem:
          "This table has no title column (title, headline or name). Pick another, or ask for a view that names one.",
      };
    }
    const order =
      (newest && dates.includes(newest) && newest) ||
      first(dates, NEWEST) ||
      dates[0] ||
      null;
    if (!order) {
      return {
        ...empty,
        dates,
        fields,
        problem:
          "This table has no date column, so the newest stories can't come first.",
      };
    }
    const rows = await readRows(link, table, order, 3);
    return {
      dates,
      fields,
      newest: order,
      problem: null,
      titles: storiesFrom(rows).map((s) => s.title),
    };
  } catch (e) {
    return { ...empty, problem: plainly(e) };
  }
}
