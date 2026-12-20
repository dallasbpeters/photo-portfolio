import type { NodePath } from "./resumeEdit.js";
import { asText, type ResumeScope, repeatEntries } from "./resumeEval.js";
import type { ResumeLayout, ResumeNode } from "./resumeLayout.js";

/**
 * The fields the editor's pickers offer.
 *
 * Worked out from the content itself: every value reachable by a dotted path
 * is an offer, with the value it holds now beside it. Inside a repeat, the
 * entry's own fields are offered under the repeat's name (`job.title`), with
 * the first entry's values as the sample.
 */

export type FieldKind = "list" | "text" | "group" | "flag";

export interface FieldEntry {
  kind: FieldKind;
  path: string;
  /** The value now, cut to one line. */
  sample: string;
}

const MAX_DEPTH = 3;
const SAMPLE_LENGTH = 60;
const SPACES = /\s+/g;

const shorten = (value: string): string => {
  const flat = value.replace(SPACES, " ").trim();
  return flat.length > SAMPLE_LENGTH
    ? `${flat.slice(0, SAMPLE_LENGTH - 1)}…`
    : flat;
};

const kindOf = (value: unknown): FieldKind => {
  if (Array.isArray(value)) {
    return "list";
  }
  if (typeof value === "boolean") {
    return "flag";
  }
  return value !== null && typeof value === "object" ? "group" : "text";
};

const sampleOf = (value: unknown): string => {
  if (Array.isArray(value)) {
    return `${value.length} ${value.length === 1 ? "entry" : "entries"}`;
  }
  if (typeof value === "boolean") {
    return value ? "yes" : "no";
  }
  return shorten(asText(value));
};

const collect = (
  rows: FieldEntry[],
  value: unknown,
  prefix: string,
  depth: number
): void => {
  if (depth > MAX_DEPTH || value === null || typeof value !== "object") {
    return;
  }
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    rows.push({ kind: kindOf(child), path, sample: sampleOf(child) });
    if (!Array.isArray(child)) {
      collect(rows, child, path, depth + 1);
    }
  }
};

/** Every path in a scope, in alphabetical order. */
export const collectFields = (scope: ResumeScope): FieldEntry[] => {
  const rows: FieldEntry[] = [];
  collect(rows, scope, "", 0);
  return rows
    .filter((row) => row.kind !== "group")
    .sort((a, b) => a.path.localeCompare(b.path));
};

/**
 * The scope a node is worked out in: the content, plus the first entry of
 * every repeat around it, its own included.
 */
export const scopeAtPath = (
  layout: ResumeLayout,
  data: ResumeScope,
  path: NodePath
): ResumeScope => {
  let scope: Record<string, unknown> = { ...data };
  let list: ResumeNode[] = layout.children;
  for (const id of path) {
    const node = list.find((child) => child.id === id);
    if (!node) {
      break;
    }
    if (node.repeat) {
      const [first] = repeatEntries(scope, node.repeat);
      scope = { ...scope, [node.repeat.as]: first };
    }
    list = node.children ?? [];
  }
  return scope;
};
