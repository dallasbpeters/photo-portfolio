/**
 * The small part of CSS the brand kit's component code uses, read so its
 * rules can be written as inline styles (scripts/framerKitInline.ts): rules
 * and their declarations, custom properties resolved to their values, and
 * selectors as parts a matcher can walk.
 */

export interface Declaration {
  prop: string;
  value: string;
}

export interface Rule {
  declarations: Declaration[];
  selectors: string[];
}

export interface Sheet {
  /** Blocks that cannot be a style attribute (@media, @keyframes), as written. */
  blocks: string[];
  rules: Rule[];
}

export interface Pseudo {
  arg?: string;
  name: string;
}

export interface Compound {
  attrs: { name: string; value?: string }[];
  classes: string[];
  pseudoElement?: string;
  pseudos: Pseudo[];
  tag?: string;
}

export interface Selector {
  /** The combinator before each part after the first: " ", ">", "+", "~". */
  combinators: string[];
  /** A combinator the selector starts with, as in :has(> a). */
  lead?: string;
  parts: Compound[];
}

const COMMENT = /\/\*[\s\S]*?\*\//g;
const FIRST_CHAR = /^./;
const IMPORTANT = /\s*!important\s*$/;
const KEBAB = /-([a-z])/g;
const VENDOR = /^-(webkit|moz|ms)-/;
const NAME = /[\w-]/;
const COMBINATOR = /[>+~]/;
const SPACE = /\s/;
const QUOTES = /^["']|["']$/g;

/** Where the bracket opened at `from` closes. */
const closeOf = (text: string, from: number, open: string, close: string) => {
  let depth = 0;
  for (let i = from; i < text.length; i += 1) {
    if (text[i] === open) {
      depth += 1;
    } else if (text[i] === close) {
      depth -= 1;
      if (depth === 0) {
        return i;
      }
    }
  }
  return text.length - 1;
};

/** `text` cut at each `mark` that is not inside brackets or quotes. */
export const splitTop = (text: string, mark: string): string[] => {
  const out: string[] = [];
  let depth = 0;
  let quote = "";
  let at = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      quote = ch === quote ? "" : quote;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === "(" || ch === "[") {
      depth += 1;
    } else if (ch === ")" || ch === "]") {
      depth -= 1;
    } else if (ch === mark && depth === 0) {
      out.push(text.slice(at, i));
      at = i + 1;
    }
  }
  out.push(text.slice(at));
  return out.map((part) => part.trim()).filter(Boolean);
};

const declarationsOf = (body: string): Declaration[] =>
  splitTop(body, ";").flatMap((line) => {
    const colon = line.indexOf(":");
    return colon < 0
      ? []
      : [
          {
            prop: line.slice(0, colon).trim(),
            value: line
              .slice(colon + 1)
              .trim()
              .replace(IMPORTANT, ""),
          },
        ];
  });

/** A stylesheet's rules, in order. @import is dropped: fonts load apart. */
export const parseSheet = (css: string): Sheet => {
  const text = css.replace(COMMENT, "");
  const sheet: Sheet = { blocks: [], rules: [] };
  let at = 0;
  while (at < text.length) {
    const open = text.indexOf("{", at);
    const semi = text.indexOf(";", at);
    const head = text.slice(at, open < 0 ? text.length : open).trim();
    if (head.startsWith("@import") && semi >= 0 && (open < 0 || semi < open)) {
      at = semi + 1;
    } else if (open < 0) {
      break;
    } else {
      const close = closeOf(text, open, "{", "}");
      if (head.startsWith("@")) {
        sheet.blocks.push(text.slice(at, close + 1).trim());
      } else {
        sheet.rules.push({
          declarations: declarationsOf(text.slice(open + 1, close)),
          selectors: splitTop(head, ","),
        });
      }
      at = close + 1;
    }
  }
  return sheet;
};

/** Every custom property the sheet sets, the last value winning. */
export const customProperties = (sheet: Sheet): Map<string, string> => {
  const vars = new Map<string, string>();
  for (const rule of sheet.rules) {
    for (const { prop, value } of rule.declarations) {
      if (prop.startsWith("--")) {
        vars.set(prop, value);
      }
    }
  }
  return vars;
};

/** `value` with each var() replaced by what it stands for. */
export const resolveVars = (
  value: string,
  vars: Map<string, string>,
  depth = 0
): string => {
  const start = value.indexOf("var(");
  if (start < 0 || depth > 12) {
    return value;
  }
  const end = closeOf(value, start + 3, "(", ")");
  const [name, ...rest] = splitTop(value.slice(start + 4, end), ",");
  const fallback = rest.join(", ");
  const known = vars.get(name);
  let found = value.slice(start, end + 1);
  if (known !== undefined) {
    found = resolveVars(known, vars, depth + 1);
  } else if (fallback) {
    found = resolveVars(fallback, vars, depth + 1);
  }
  const tail = resolveVars(value.slice(end + 1), vars, depth);
  return `${value.slice(0, start)}${found}${tail}`;
};

/** background-color → backgroundColor; -webkit-x → WebkitX. */
export const styleKey = (prop: string): string => {
  const vendor = VENDOR.exec(prop);
  const plain = vendor ? prop.slice(vendor[0].length) : prop;
  const camel = plain.replace(KEBAB, (_, c: string) => c.toUpperCase());
  if (!vendor) {
    return camel;
  }
  const lead =
    vendor[1] === "ms"
      ? "ms"
      : vendor[1].replace(FIRST_CHAR, (c) => c.toUpperCase());
  return `${lead}${camel.replace(FIRST_CHAR, (c) => c.toUpperCase())}`;
};

const emptyCompound = (): Compound => ({ attrs: [], classes: [], pseudos: [] });

const readName = (text: string, from: number): number => {
  let i = from;
  while (i < text.length && NAME.test(text[i])) {
    i += 1;
  }
  return i;
};

/** One piece of a compound (.a, [b], :c, a tag) read at `at`; where it ends. */
const readPiece = (text: string, at: number, into: Compound): number => {
  const ch = text[at];
  if (ch === ".") {
    const end = readName(text, at + 1);
    into.classes.push(text.slice(at + 1, end));
    return end;
  }
  if (ch === "[") {
    const end = closeOf(text, at, "[", "]");
    const [name, value] = text.slice(at + 1, end).split("=");
    into.attrs.push({
      name: name.trim(),
      value: value === undefined ? undefined : value.trim().replace(QUOTES, ""),
    });
    return end + 1;
  }
  if (ch === ":") {
    const element = text[at + 1] === ":";
    const start = at + (element ? 2 : 1);
    const end = readName(text, start);
    const name = text.slice(start, end);
    if (element) {
      into.pseudoElement = name;
      return end;
    }
    if (text[end] === "(") {
      const close = closeOf(text, end, "(", ")");
      into.pseudos.push({ arg: text.slice(end + 1, close).trim(), name });
      return close + 1;
    }
    into.pseudos.push({ name });
    return end;
  }
  if (ch === "*") {
    return at + 1;
  }
  const end = readName(text, at);
  into.tag = text.slice(at, end).toLowerCase();
  return Math.max(end, at + 1);
};

/** A new compound, with the combinator before it put on the selector. */
const openCompound = (selector: Selector, pending: string): Compound => {
  if (selector.parts.length > 0) {
    selector.combinators.push(pending || " ");
  } else if (pending.trim()) {
    selector.lead = pending;
  }
  return emptyCompound();
};

/** A selector as its compounds and the combinators between them. */
export const parseSelector = (source: string): Selector => {
  const text = source.trim();
  const selector: Selector = { combinators: [], parts: [] };
  let current: Compound | null = null;
  let pending = "";
  let at = 0;
  while (at < text.length) {
    const ch = text[at];
    if (SPACE.test(ch) || COMBINATOR.test(ch)) {
      if (current) {
        selector.parts.push(current);
        current = null;
      }
      pending = COMBINATOR.test(ch) ? ch : pending || " ";
      at += 1;
    } else {
      if (!current) {
        current = openCompound(selector, pending);
        pending = "";
      }
      at = readPiece(text, at, current);
    }
  }
  if (current) {
    selector.parts.push(current);
  }
  return selector;
};

const compoundWeight = (part: Compound): number => {
  let weight = part.classes.length * 10 + part.attrs.length * 10;
  weight += part.tag ? 1 : 0;
  weight += part.pseudoElement ? 1 : 0;
  for (const pseudo of part.pseudos) {
    const inner =
      pseudo.arg && ["not", "is", "has"].includes(pseudo.name)
        ? Math.max(...splitTop(pseudo.arg, ",").map(specificity))
        : 10;
    weight += pseudo.name === "where" ? 0 : inner;
  }
  return weight;
};

/** How strongly a selector applies: classes ten, tags one. */
export function specificity(source: string): number {
  return parseSelector(source).parts.reduce(
    (sum, part) => sum + compoundWeight(part),
    0
  );
}

/** A selector that needs a stylesheet: it names a pseudo-element. */
export const needsSheet = (source: string): boolean =>
  parseSelector(source).parts.some((part) => part.pseudoElement !== undefined);
