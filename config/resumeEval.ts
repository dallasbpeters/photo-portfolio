import type {
  ResumeCondition,
  ResumeExpr,
  ResumeRepeat,
} from "./resumeLayout.js";

/**
 * Working out a layout's expressions against the content.
 *
 * One implementation, used by the drawing (ResumeView.tsx) and by the
 * editor's field picker, so the sample the editor shows is the text the page
 * prints.
 *
 * The contract: an expression always gives a string. A missing path, a null,
 * an object or a list all give "", so a gap in the content can never print
 * the word "undefined".
 */

/** The names in scope: `resume`, plus one for each enclosing repeat. */
export type ResumeScope = Readonly<Record<string, unknown>>;

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const MONTH = /^(\d{4})-(\d{2})/;
const PRESENT = "Present";
const DASH = " – ";

/** "2021-03" as "March 2021"; anything else as it is. */
export const formatMonthYear = (value: string): string => {
  const match = MONTH.exec(value);
  const name = match ? MONTHS[Number(match[2]) - 1] : undefined;
  return match && name ? `${name} ${match[1]}` : value.trim();
};

/** "March 2021 – Present", or what there is of it. */
export const formatDateRange = (
  start: string,
  end: string,
  current: boolean
): string => {
  const from = formatMonthYear(start);
  const to = current ? PRESENT : formatMonthYear(end);
  return [from, to].filter(Boolean).join(DASH);
};

/** Walks a dotted path. A gap gives undefined; it never throws. */
export const lookup = (scope: ResumeScope, path: string): unknown => {
  let value: unknown = scope;
  for (const key of path.split(".")) {
    if (value === null || value === undefined || typeof value !== "object") {
      return;
    }
    value = (value as Record<string, unknown>)[key];
  }
  return value;
};

export const asText = (value: unknown): string => {
  if (typeof value === "string") {
    return value;
  }
  return typeof value === "number" ? String(value) : "";
};

const compact = (values: string[]): string[] =>
  values.map((value) => value.trim()).filter(Boolean);

const listValues = (
  scope: ResumeScope,
  source: string,
  path?: string
): string[] => {
  const raw = lookup(scope, source);
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.map((entry) =>
    asText(path === undefined ? entry : lookup(entry as ResumeScope, path))
  );
};

const PLACEHOLDER = /\{([a-zA-Z][a-zA-Z0-9.]*)\}/g;

const fillTemplate = (template: string, scope: ResumeScope): string =>
  template.replace(PLACEHOLDER, (_all, path: string) =>
    asText(lookup(scope, path))
  );

const firstFilled = (list: ResumeExpr[], scope: ResumeScope): string => {
  for (const part of list) {
    const value = evaluate(part, scope);
    if (value !== "") {
      return value;
    }
  }
  return "";
};

/** What an expression prints. */
export function evaluate(expr: ResumeExpr, scope: ResumeScope): string {
  switch (expr.kind) {
    case "static":
      return expr.value;
    case "field":
      return asText(lookup(scope, expr.path));
    case "template":
      return fillTemplate(expr.value, scope);
    case "join":
      return compact(expr.parts.map((part) => evaluate(part, scope))).join(
        expr.separator
      );
    case "listJoin":
      return compact(listValues(scope, expr.source, expr.path)).join(
        expr.separator
      );
    case "dateRange":
      return formatDateRange(
        asText(lookup(scope, expr.start)),
        asText(lookup(scope, expr.end)),
        expr.current ? Boolean(lookup(scope, expr.current)) : false
      );
    case "monthYear":
      return formatMonthYear(asText(lookup(scope, expr.path)));
    case "fallback":
      return firstFilled(expr.parts, scope);
    default: {
      const value = evaluate(expr.expr, scope);
      return value === "" ? "" : `${expr.prefix}${value}`;
    }
  }
}

/** Whether a node's `when` lets it draw. */
export const testCondition = (
  condition: ResumeCondition,
  scope: ResumeScope
): boolean => {
  if (condition.kind === "nonEmpty") {
    return evaluate(condition.expr, scope).trim() !== "";
  }
  const value = lookup(scope, condition.path);
  return Array.isArray(value) ? value.length > 0 : Boolean(value);
};

/** The entries a repeat draws: the list at its source; else none. */
export const repeatEntries = (
  scope: ResumeScope,
  repeat: ResumeRepeat
): unknown[] => {
  const raw = lookup(scope, repeat.source);
  return Array.isArray(raw) ? raw : [];
};
