/**
 * Whether a selector matches an element of a kit component, and under what
 * conditions: always, never, or while a state (:hover) or an attribute the
 * code sets (aria-current) holds. Used by scripts/framerKitInline.ts.
 */
import type { Compound, Declaration, Selector } from "./framerKitCss.js";
import { parseSelector, splitTop } from "./framerKitCss.js";
import type { JsxNode } from "./framerKitJsx.js";

export interface Attr {
  expr?: string;
  value?: string | true;
}

export interface Chunk {
  conds: string[];
  declarations: Declaration[];
  order: number;
  weight: number;
}

export interface El {
  attrs: Map<string, Attr>;
  children: El[];
  chunks: Chunk[];
  classes: string[];
  id: string;
  inBody: boolean;
  keyExpr?: string;
  node: JsxNode;
  parent?: El;
  /** The custom properties in force here: its own over its parent's. */
  scope?: Map<string, string>;
  stateful: boolean;
  tag: string;
}

/** The conditions a match holds under: none (always), or null (never). */
export type Conds = string[] | null;

const STATES: Record<string, string> = {
  active: "active",
  focus: "focus",
  "focus-visible": "focus-visible",
  "focus-within": "focus",
  hover: "hover",
};
const NTH = /^(?:([+-]?\d*)n)?\s*(?:([+-])?\s*(\d+))?$/;
export const WORD = /^[a-z][\w-]*$/;
const STEPS: Record<string, number> = { "": 1, "-": -1, "+": 1 };
export const SPACES = /\s+/;
const HTML_NAME: Record<string, string> = { for: "htmlFor" };

const and = (a: Conds, b: Conds): Conds => (a && b ? [...a, ...b] : null);

export const all = (conds: string[]): string =>
  conds.map((c) => `(${c})`).join(" && ");

/** True when any of them holds. */
const or = (list: Conds[]): Conds => {
  const found = list.filter((c): c is string[] => c !== null);
  if (found.length === 0) {
    return null;
  }
  if (found.some((c) => c.length === 0)) {
    return [];
  }
  return found.length === 1 ? found[0] : [found.map(all).join(" || ")];
};

export const stateId = (el: El): string =>
  el.keyExpr ? `"${el.id}:" + String(${el.keyExpr})` : `"${el.id}"`;

const siblingsOf = (el: El): El[] => el.parent?.children ?? [el];

const nthMatches = (arg: string, place: number): boolean => {
  if (arg === "odd" || arg === "even") {
    return place % 2 === (arg === "odd" ? 1 : 0);
  }
  const found = NTH.exec(arg.trim());
  if (!found) {
    return false;
  }
  const [, raw] = found;
  let step = 0;
  if (raw !== undefined) {
    step = STEPS[raw] ?? Number(raw);
  }
  const offset = Number(found[3] ?? 0) * (found[2] === "-" ? -1 : 1);
  if (step === 0) {
    return place === offset;
  }
  const count = (place - offset) / step;
  return Number.isInteger(count) && count >= 0;
};

const matchAttr = (el: El, name: string, value?: string): Conds => {
  const attr = el.attrs.get(HTML_NAME[name] ?? name);
  if (!attr) {
    return null;
  }
  if (attr.expr !== undefined) {
    return [
      value === undefined
        ? `((${attr.expr}) as any) != null && ((${attr.expr}) as any) !== false`
        : `String(${attr.expr}) === ${JSON.stringify(value)}`,
    ];
  }
  if (value === undefined) {
    return [];
  }
  return (attr.value === true ? "" : attr.value) === value ? [] : null;
};

const position = (el: El, sameTag: boolean): { at: number; of: number } => {
  const list = siblingsOf(el).filter((s) => !sameTag || s.tag === el.tag);
  return { at: list.indexOf(el) + 1, of: list.length };
};

const yes = (holds: boolean): Conds => (holds ? [] : null);

function matchPseudo(
  el: El,
  name: string,
  arg: string | undefined,
  warn: (m: string) => void
): Conds {
  const state = STATES[name];
  if (state) {
    el.stateful = true;
    return [`kitSt[${stateId(el)} + ":${state}"]`];
  }
  const inner = () => splitTop(arg ?? "", ",").map((s) => parseSelector(s));
  switch (name) {
    case "not": {
      const found = inner().map((s) => matchSelector(el, s, warn));
      if (found.some((c) => c !== null && c.length === 0)) {
        return null;
      }
      return found.flatMap((c) => (c ? [`!(${all(c)})`] : []));
    }
    case "is":
    case "where":
      return or(inner().map((s) => matchSelector(el, s, warn)));
    case "has":
      return or(inner().map((s) => matchHas(el, s, warn)));
    case "first-child":
      return yes(position(el, false).at === 1);
    case "last-child": {
      const p = position(el, false);
      return yes(p.at === p.of);
    }
    case "first-of-type":
      return yes(position(el, true).at === 1);
    case "nth-child":
      return yes(nthMatches(arg ?? "", position(el, false).at));
    case "disabled":
      return matchAttr(el, "disabled");
    default:
      warn(`:${name} is not read`);
      return null;
  }
}

function matchCompound(
  el: El,
  part: Compound,
  warn: (m: string) => void
): Conds {
  if (part.tag && part.tag !== el.tag) {
    return null;
  }
  if (part.classes.some((c) => !el.classes.includes(c))) {
    return null;
  }
  let conds: Conds = [];
  for (const attr of part.attrs) {
    conds = conds && and(conds, matchAttr(el, attr.name, attr.value));
  }
  for (const pseudo of part.pseudos) {
    conds = conds && and(conds, matchPseudo(el, pseudo.name, pseudo.arg, warn));
  }
  return conds;
}

const descendants = (el: El): El[] =>
  el.children.flatMap((child) => [child, ...descendants(child)]);

const ancestors = (el: El): El[] =>
  el.parent ? [el.parent, ...ancestors(el.parent)] : [];

/** :has(> a) and :has(a): an element under this one matches. */
function matchHas(
  el: El,
  selector: Selector,
  warn: (m: string) => void
): Conds {
  if (selector.parts.length !== 1) {
    warn(":has() with more than one part is not read");
    return null;
  }
  const from = selector.lead === ">" ? el.children : descendants(el);
  return or(from.map((c) => matchCompound(c, selector.parts[0], warn)));
}

/** The elements a combinator leads back to from `el`. */
const across = (el: El, combinator: string): El[] => {
  const siblings = siblingsOf(el);
  const before = siblings.slice(0, siblings.indexOf(el));
  if (combinator === ">") {
    return el.parent ? [el.parent] : [];
  }
  if (combinator === "+") {
    return before.slice(-1);
  }
  return combinator === "~" ? before : ancestors(el);
};

export function matchSelector(
  el: El,
  selector: Selector,
  warn: (m: string) => void,
  index = selector.parts.length - 1
): Conds {
  const here = matchCompound(el, selector.parts[index], warn);
  if (!here || index === 0) {
    return here;
  }
  const back = across(el, selector.combinators[index - 1]);
  return and(
    here,
    or(back.map((b) => matchSelector(b, selector, warn, index - 1)))
  );
}
