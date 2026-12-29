import type { PrintFile } from "../../config/printers.js";
import type { Answer } from "./clientPortal.js";
import type { getSql } from "./db.js";

/** What printOrders.ts and printCheckout.ts both need. */

export type Sql = ReturnType<typeof getSql>;

export interface Session {
  email: string;
  role: string;
  userId: string;
}

export const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const SKU = /^[\w.-]{2,160}$/;
export const COUNTRY = /^[A-Z]{2}$/;
export const AREA = /^[\w-]{1,40}$/;
const MAX_COPIES = 10_000;

export const refuse = (status: number, error: string): Answer => ({
  body: { error },
  status,
});
export const ok = (body: unknown): Answer => ({ body, status: 200 });

export const text = (value: unknown, max: number): string =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

export const copiesOf = (value: unknown): number | null =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 1 &&
  value <= MAX_COPIES
    ? value
    : null;

export const countryOf = (value: unknown): string | null => {
  const code = text(value, 2).toUpperCase();
  return COUNTRY.test(code) ? code : null;
};

/** A product's options: short names and values, at most twenty. */
export const attributesOf = (value: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [name, v] of Object.entries(value).slice(0, 20)) {
      if (AREA.test(name) && typeof v === "string" && v.length <= 60) {
        out[name] = v;
      }
    }
  }
  return out;
};

/**
 * The card sets paired in the client area (brand_decks.paired_deck_id), as
 * print file sources: "board:front frame" → "board:back frame".
 */
export const listCardPairs = async (
  sql: Sql,
  kitId: string
): Promise<Map<string, string>> => {
  const rows = (await sql`
    SELECT f.board_id AS fb, f.frame_id AS ff, b.board_id AS bb, b.frame_id AS bf
    FROM brand_decks f JOIN brand_decks b ON b.id = f.paired_deck_id
    WHERE f.kit_id = ${kitId} AND f.frame_id IS NOT NULL
      AND b.frame_id IS NOT NULL`) as {
    bb: string;
    bf: string;
    fb: string;
    ff: string;
  }[];
  return new Map(rows.map((r) => [`${r.fb}:${r.ff}`, `${r.bb}:${r.bf}`]));
};

export const listFiles = async (
  sql: Sql,
  kitId: string
): Promise<PrintFile[]> => {
  const rows = (await sql`
    SELECT id, source, design, name, url, width_in, height_in, bleed_in, pages,
      updated_at
    FROM print_files WHERE kit_id = ${kitId} ORDER BY name`) as {
    bleed_in: number;
    design: string;
    height_in: number | null;
    id: string;
    name: string;
    pages: number;
    source: string;
    updated_at: string;
    url: string;
    width_in: number | null;
  }[];
  return rows.map((r) => ({
    bleedIn: r.bleed_in,
    design: r.design,
    heightIn: r.height_in,
    id: r.id,
    name: r.name,
    pages: r.pages,
    source: r.source,
    updatedAt: new Date(r.updated_at).toISOString(),
    url: r.url,
    widthIn: r.width_in,
  }));
};
