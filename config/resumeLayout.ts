/**
 * A resume's layout as data: a tree of boxes and text, with nothing that
 * cannot survive JSON. The same tree draws the editor's preview, the public
 * page and the PDF (ResumeView.tsx walks it), so there is one layout.
 *
 * Two things stay out of the tree:
 * - Style values. A node's `style` is the name of a rule in the theme
 *   (resumeTheme.ts). The tree says which rule; the theme says how it looks.
 * - Words. A node's `content` is an expression that reads the content
 *   (`resume.summary`), or the current entry of a `repeat` (`job.title`).
 *
 * The model follows the resume PDF builder in the justice-website project.
 */

/** A string-valued expression. A missing path is "", never "undefined". */
export type ResumeExpr =
  /** Fixed words, e.g. a section heading. */
  | { kind: "static"; value: string }
  /** One path, e.g. `resume.summary` or `job.title`. */
  | { kind: "field"; path: string }
  /** Words with `{path}` placeholders. */
  | { kind: "template"; value: string }
  /** The parts that are not empty, joined. */
  | { kind: "join"; parts: ResumeExpr[]; separator: string }
  /** The entries of a list, joined; `path` picks a field of each. */
  | { kind: "listJoin"; path?: string; separator: string; source: string }
  /** "March 2021 – Present", from two month paths and a "current" path. */
  | { current?: string; end: string; kind: "dateRange"; start: string }
  /** A month path as "March 2021". */
  | { kind: "monthYear"; path: string }
  /** The first part that is not empty. */
  | { kind: "fallback"; parts: ResumeExpr[] }
  /** `prefix` and the value, or "" when the value is empty. */
  | { expr: ResumeExpr; kind: "prefixed"; prefix: string };

export type ResumeExprKind = ResumeExpr["kind"];

/** Whether a node is drawn. */
export type ResumeCondition =
  /** The path holds something; a list must have an entry. */
  | { kind: "present"; path: string }
  /** The expression gives some words. */
  | { expr: ResumeExpr; kind: "nonEmpty" };

/** Draw the node once for each entry of a list, named `as`. */
export interface ResumeRepeat {
  as: string;
  source: string;
}

export type ResumeNodeType = "view" | "text" | "span" | "image" | "rule";
export type ResumeTag = "h1" | "h2" | "h3";
export const RESUME_TAGS: ResumeTag[] = ["h1", "h2", "h3"];

/**
 * One node.
 *
 * - `view`: a box that holds other nodes.
 * - `text`: a line or paragraph. Its words are `content`, or `span` children
 *   for mixed runs (a bold label, then plain words).
 * - `span`: a run of words inside a `text`.
 * - `image`: a picture; `src` is a path to its address. Gone when empty.
 * - `rule`: a line across (a styled empty box).
 */
export interface ResumeNode {
  children?: ResumeNode[];
  content?: ResumeExpr;
  /** A text or span that is a link: an expression giving its address. */
  href?: ResumeExpr;
  /** Unique among its siblings. */
  id: string;
  /** Kept on one sheet when printed, where the printer can. */
  keepTogether?: boolean;
  repeat?: ResumeRepeat;
  /** A path to a picture's address (image only). */
  src?: string;
  /** The name of a rule in the theme. */
  style?: string;
  /** What a text is to a screen reader: a heading, else a paragraph. */
  tag?: ResumeTag;
  type: ResumeNodeType;
  when?: ResumeCondition;
}

export interface ResumeLayout {
  children: ResumeNode[];
  version: 1;
}

export const RESUME_NODE_TYPES: ResumeNodeType[] = [
  "view",
  "text",
  "span",
  "image",
  "rule",
];

const MAX_NODES = 400;
const MAX_DEPTH = 8;
const MAX_WORDS = 600;
const ID = /^[a-z][a-zA-Z0-9-]{0,39}$/;
const PATH = /^[a-zA-Z][a-zA-Z0-9]*(\.[a-zA-Z][a-zA-Z0-9]*){0,5}$/;
const NAME = /^[a-z][a-zA-Z0-9]{0,23}$/;
/** A rule's name: the same shape as an id. */
export const RULE_NAME = /^[a-z][a-zA-Z0-9-]{0,39}$/;

const isBag = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const words = (value: unknown): string =>
  typeof value === "string" ? value.slice(0, MAX_WORDS) : "";

const pathOf = (value: unknown): string | null =>
  typeof value === "string" && PATH.test(value) ? value : null;

const parts = (value: unknown, depth: number): ResumeExpr[] =>
  Array.isArray(value)
    ? value
        .slice(0, 8)
        .map((part) => cleanResumeExpr(part, depth + 1))
        .filter((part): part is ResumeExpr => part !== null)
    : [];

const cleanDateRange = (raw: Record<string, unknown>): ResumeExpr | null => {
  const start = pathOf(raw.start);
  const end = pathOf(raw.end);
  const current = pathOf(raw.current);
  return start && end
    ? { ...(current ? { current } : {}), end, kind: "dateRange", start }
    : null;
};

const cleanListJoin = (raw: Record<string, unknown>): ResumeExpr | null => {
  const source = pathOf(raw.source);
  const path = pathOf(raw.path);
  return source
    ? {
        kind: "listJoin",
        ...(path ? { path } : {}),
        separator: words(raw.separator).slice(0, 12),
        source,
      }
    : null;
};

const onePath = (
  kind: "field" | "monthYear",
  raw: Record<string, unknown>
): ResumeExpr | null => {
  const path = pathOf(raw.path);
  return path ? { kind, path } : null;
};

/** An expression, or null when it is not well formed. */
export function cleanResumeExpr(value: unknown, depth = 0): ResumeExpr | null {
  if (!isBag(value) || depth > 3) {
    return null;
  }
  switch (value.kind) {
    case "static":
    case "template":
      return { kind: value.kind, value: words(value.value) };
    case "field":
    case "monthYear":
      return onePath(value.kind, value);
    case "join":
      return {
        kind: "join",
        parts: parts(value.parts, depth),
        separator: words(value.separator).slice(0, 12),
      };
    case "fallback":
      return { kind: "fallback", parts: parts(value.parts, depth) };
    case "listJoin":
      return cleanListJoin(value);
    case "dateRange":
      return cleanDateRange(value);
    case "prefixed": {
      const expr = cleanResumeExpr(value.expr, depth + 1);
      return expr
        ? { expr, kind: "prefixed", prefix: words(value.prefix).slice(0, 40) }
        : null;
    }
    default:
      return null;
  }
}

const cleanCondition = (value: unknown): ResumeCondition | null => {
  if (!isBag(value)) {
    return null;
  }
  if (value.kind === "present") {
    const path = pathOf(value.path);
    return path ? { kind: "present", path } : null;
  }
  if (value.kind === "nonEmpty") {
    const expr = cleanResumeExpr(value.expr);
    return expr ? { expr, kind: "nonEmpty" } : null;
  }
  return null;
};

const cleanRepeat = (value: unknown): ResumeRepeat | null => {
  if (!isBag(value)) {
    return null;
  }
  const source = pathOf(value.source);
  return source && typeof value.as === "string" && NAME.test(value.as)
    ? { as: value.as, source }
    : null;
};

interface Budget {
  left: number;
}

const cleanNode = (
  value: unknown,
  depth: number,
  budget: Budget
): ResumeNode | null => {
  if (!isBag(value) || budget.left <= 0) {
    return null;
  }
  const type = RESUME_NODE_TYPES.find((t) => t === value.type);
  if (!(type && typeof value.id === "string" && ID.test(value.id))) {
    return null;
  }
  budget.left -= 1;
  const content = cleanResumeExpr(value.content);
  const href = cleanResumeExpr(value.href);
  const repeat = cleanRepeat(value.repeat);
  const when = cleanCondition(value.when);
  const src = pathOf(value.src);
  const style =
    typeof value.style === "string" && RULE_NAME.test(value.style)
      ? value.style
      : null;
  const tag = RESUME_TAGS.find((t) => t === value.tag);
  const holds = type === "view" || type === "text";
  const children = holds ? cleanNodes(value.children, depth + 1, budget) : [];
  return {
    ...(children.length > 0 ? { children } : {}),
    ...(content && type !== "view" ? { content } : {}),
    ...(href ? { href } : {}),
    id: value.id,
    ...(value.keepTogether === true ? { keepTogether: true } : {}),
    ...(repeat ? { repeat } : {}),
    ...(src && type === "image" ? { src } : {}),
    ...(style ? { style } : {}),
    ...(tag && type === "text" ? { tag } : {}),
    type,
    ...(when ? { when } : {}),
  };
};

function cleanNodes(
  value: unknown,
  depth: number,
  budget: Budget
): ResumeNode[] {
  if (!Array.isArray(value) || depth > MAX_DEPTH) {
    return [];
  }
  const seen = new Set<string>();
  const kept: ResumeNode[] = [];
  for (const entry of value) {
    const node = cleanNode(entry, depth, budget);
    if (node && !seen.has(node.id)) {
      seen.add(node.id);
      kept.push(node);
    }
  }
  return kept;
}

/** A stored or posted layout, keeping only what is well formed; else null. */
export const cleanResumeLayout = (value: unknown): ResumeLayout | null => {
  if (!isBag(value) || value.version !== 1) {
    return null;
  }
  return {
    children: cleanNodes(value.children, 0, { left: MAX_NODES }),
    version: 1,
  };
};
