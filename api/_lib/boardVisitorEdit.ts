import { createHmac, timingSafeEqual } from "node:crypto";
import { isVisitorText, TEXT_FIELD } from "../../config/visitorText.js";
import { loadItems } from "./boardItemsStore.js";
import { keepBaseline, recordVersion } from "./boardVersions.js";
import { componentsUsedBy } from "./brandComponents.js";
import type { getSql } from "./db.js";
import { passwordMatches, type ReviewAccess } from "./reviewAccess.js";

/**
 * Visitors changing a published board's words (db/patches/054).
 *
 * The board has an edit password (boards.edit_access, hashed as a review's
 * is: reviewAccess.ts). Entering it gets a pass, an HMAC of the board and its
 * current hash, which the page keeps and sends with each edit; changing the
 * password ends every pass given for the old one.
 *
 * What a visitor may change is what the board's frames expose: the words of
 * text layers switched to "Visitors can edit" (config/visitorText.ts), and
 * the text and colour settings of the component copies on it, as their
 * components allow (overridable; a colour as plain hex). Nothing else on the
 * board is theirs.
 * Each edit is kept in the board's history with the name they gave.
 */

type Sql = ReturnType<typeof getSql>;

export const MAX_AUTHOR = 60;
/** A colour a visitor may set: plain hex, nothing a page could run. */
const HEX_COLOUR = /^#[\da-f]{6}([\da-f]{2})?$/i;
export const MAX_VALUE = 4000;
const MAX_CHANGES = 100;

export interface VisitorChange {
  itemId: string;
  propId: string;
  value: string;
}

const bag = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;

/** Open to anyone with the link, no password: `{ "open": true }`. */
export const isOpenBoard = (raw: unknown): boolean => bag(raw)?.open === true;

export const accessOfBoard = (raw: unknown): ReviewAccess | null => {
  const o = bag(raw);
  return typeof o?.hash === "string" && typeof o.salt === "string"
    ? { hash: o.hash, salt: o.salt }
    : null;
};

const key = (): string => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("There is no key to sign board passes with");
  }
  return secret;
};

export const boardPassFor = (boardId: string, access: ReviewAccess): string =>
  createHmac("sha256", key())
    .update(`board-edit-pass:${boardId}:${access.hash}`)
    .digest("base64url");

export const boardPassValid = (
  pass: unknown,
  boardId: string,
  access: ReviewAccess
): boolean => {
  if (typeof pass !== "string" || pass.length > 100) {
    return false;
  }
  const expected = Buffer.from(boardPassFor(boardId, access));
  const given = Buffer.from(pass);
  return expected.length === given.length && timingSafeEqual(expected, given);
};

export const unlockBoard = (
  password: unknown,
  boardId: string,
  access: ReviewAccess
): string | null =>
  typeof password === "string" && passwordMatches(password, access)
    ? boardPassFor(boardId, access)
    : null;

/** The changes asked for, well-formed ones only. */
export const parseChanges = (raw: unknown): VisitorChange[] =>
  (Array.isArray(raw) ? raw : [])
    .slice(0, MAX_CHANGES)
    .map(bag)
    .flatMap((o) =>
      o &&
      typeof o.itemId === "string" &&
      typeof o.propId === "string" &&
      typeof o.value === "string"
        ? [
            {
              itemId: o.itemId,
              propId: o.propId,
              value: o.value.replace(/\0/g, "").slice(0, MAX_VALUE),
            },
          ]
        : []
    );

/** A visitor's name as it goes in the history. */
export const cleanAuthor = (raw: unknown): string | null => {
  const name = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
  return name ? name.slice(0, MAX_AUTHOR) : null;
};

type Rule = (change: VisitorChange) => boolean;

/**
 * Which changes a visitor may make on these items: the words of a text layer
 * switched on for them, or an exposed text or colour setting of a component
 * copy (a colour as plain hex only).
 */
export const visitorRules = (
  items: { config?: unknown; id: string; kind: string }[],
  components: {
    id: string;
    props: { id: string; overridable?: boolean; type: string }[];
  }[]
): { allowed: Rule; isOpenText: Rule } => {
  const isOpenText: Rule = (change) => {
    const item = items.find((i) => i.id === change.itemId);
    return Boolean(item && change.propId === TEXT_FIELD && isVisitorText(item));
  };
  const allowed: Rule = (change) => {
    if (isOpenText(change)) {
      return true;
    }
    const item = items.find((i) => i.id === change.itemId);
    const componentId = bag(item?.config)?.component;
    const component = components.find((c) => c.id === componentId);
    const prop = component?.props.find((p) => p.id === change.propId);
    const fits =
      prop?.type === "text" ||
      (prop?.type === "color" && HEX_COLOUR.test(change.value));
    return item?.kind === "component" && fits && prop?.overridable !== false;
  };
  return { allowed, isOpenText };
};

/**
 * Applies a visitor's changes: each must be an exposed text setting of a
 * component copy on this board. Returns how many were applied; those that
 * aren't allowed are left out.
 */
export const applyVisitorChanges = async (
  sql: Sql,
  boardId: string,
  author: string,
  changes: VisitorChange[]
): Promise<number> => {
  const items = await loadItems(sql, boardId);
  const components = await componentsUsedBy(sql, items);
  const { allowed, isOpenText } = visitorRules(items, components);
  const applied = changes.filter(allowed);
  if (applied.length === 0) {
    return 0;
  }
  await keepBaseline(sql, boardId);
  for (const change of applied) {
    if (isOpenText(change)) {
      // biome-ignore lint/performance/noAwaitInLoops: the HTTP driver has no batch; a visitor saves a few fields at a time
      await sql`
        UPDATE board_items SET body = ${change.value}
        WHERE id = ${change.itemId} AND board_id = ${boardId}
      `;
      continue;
    }
    await sql`
      UPDATE board_items
      SET config = jsonb_set(
        coalesce(config, '{}'::jsonb),
        '{props}',
        coalesce(config -> 'props', '{}'::jsonb)
          || jsonb_build_object(${change.propId}::text, ${change.value}::text),
        true
      )
      WHERE id = ${change.itemId} AND board_id = ${boardId}
    `;
  }
  await sql`UPDATE boards SET updated_at = now() WHERE id = ${boardId}`;
  await recordVersion(sql, boardId, {
    author,
    note: `Changed ${applied.length} ${applied.length === 1 ? "field" : "fields"}`,
    source: "visitor",
  });
  return applied.length;
};
