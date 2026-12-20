/**
 * A reader for the JSX the brand kit's component code is written in: each
 * element with its tag, its attributes and where they sit in the text, and
 * the elements inside it. It reads what config/componentSource.ts writes
 * (one exported function, its props with defaults, plain JSX); it is not a
 * parser for every TypeScript file.
 */

export interface JsxAttr {
  /** Where the attribute ends in the text. */
  end: number;
  /** The code it is set to, when that is not a plain value. */
  expr?: string;
  name: string;
  start: number;
  /** Its plain value; true for an attribute with no value. */
  value?: string | true;
}

export interface JsxNode {
  attrs: JsxAttr[];
  /** Just before the `>` or `/>` that ends the opening tag. */
  attrsEnd: number;
  children: JsxChild[];
  /** The tag name in the closing tag. */
  closeTag?: { end: number; start: number };
  tag: string;
  tagEnd: number;
  tagStart: number;
}

/** An element, or a name drawn in its place: `{summary}`. */
export type JsxChild = JsxNode | { ref: string };

export interface JsxComponent {
  /** Just inside the function body's `{`. */
  bodyStart: number;
  /** The JSX each prop starts as, by the prop's name. */
  defaults: Map<string, JsxNode[]>;
  roots: JsxNode[];
}

const NAME = /[\w.]/;
const ATTR_NAME = /[\w:-]/;
const SPACE = /\s/;
const IDENT = /^[A-Za-z_$][\w$]*$/;
const PLAIN = /^(?:"([^"]*)"|'([^']*)'|(-?\d+(?:\.\d+)?))$/;
const WORD_CHAR = /[\w$]/;
const LETTER = /[A-Za-z]/;
const BEFORE_JSX = new Set([
  "(",
  ",",
  "{",
  "[",
  "=",
  "?",
  ":",
  "&",
  "|",
  ">",
  ";",
  "!",
]);
const OPENERS = new Set(["(", "[", "{"]);
const CLOSERS = new Set([")", "]", "}"]);

export const isNode = (child: JsxChild): child is JsxNode => "tag" in child;

/** How much deeper in brackets the code is after `ch`. */
const depthChange = (ch: string): number =>
  Number(OPENERS.has(ch)) - Number(CLOSERS.has(ch));

/** The word being read once `ch` is added; `before` is the last character that was not space. */
const nextWord = (
  word: string,
  before: string,
  ch: string,
  gap: boolean
): string => {
  if (WORD_CHAR.test(ch)) {
    return gap || !WORD_CHAR.test(before) ? ch : word + ch;
  }
  return SPACE.test(ch) ? word : "";
};

class Reader {
  readonly src: string;

  constructor(src: string) {
    this.src = src;
  }

  /** The index after the string or template that starts at `at`. */
  skipString(at: number, into: JsxChild[]): number {
    const quote = this.src[at];
    let i = at + 1;
    while (i < this.src.length && this.src[i] !== quote) {
      if (this.src[i] === "\\") {
        i += 1;
      } else if (quote === "`" && this.src.startsWith("${", i)) {
        i = this.scanCode(i + 2, into);
      }
      i += 1;
    }
    return i + 1;
  }

  skipComment(at: number): number {
    if (this.src.startsWith("//", at)) {
      const end = this.src.indexOf("\n", at);
      return end < 0 ? this.src.length : end;
    }
    const end = this.src.indexOf("*/", at);
    return end < 0 ? this.src.length : end + 2;
  }

  /** True when a `<` at `at` starts an element, not a comparison or a type. */
  startsJsx(at: number, before: string, word: string): boolean {
    const next = this.src[at + 1] ?? "";
    if (!(next === ">" || LETTER.test(next))) {
      return false;
    }
    return before === "" || BEFORE_JSX.has(before) || word === "return";
  }

  /**
   * Reads code from `at` to the bracket that closes it (or to `stop`), and
   * returns where that is. Elements found on the way are put in `into`.
   */
  scanCode(at: number, into: JsxChild[], stop = this.src.length): number {
    let depth = 0;
    let before = "";
    let word = "";
    let gap = false;
    let i = at;
    while (i < stop) {
      const ch = this.src[i];
      if (ch === '"' || ch === "'" || ch === "`") {
        i = this.skipString(i, into);
        before = '"';
        word = "";
      } else if (this.src.startsWith("//", i) || this.src.startsWith("/*", i)) {
        i = this.skipComment(i);
      } else if (ch === "<" && this.startsJsx(i, before, word)) {
        i = this.readElement(i, into);
        before = ">";
        word = "";
      } else {
        if (CLOSERS.has(ch) && depth === 0) {
          return i;
        }
        depth += depthChange(ch);
        word = nextWord(word, before, ch, gap);
        gap = SPACE.test(ch);
        before = gap ? before : ch;
        i += 1;
      }
    }
    return stop;
  }

  skipSpace(at: number): number {
    let i = at;
    while (i < this.src.length && SPACE.test(this.src[i])) {
      i += 1;
    }
    return i;
  }

  readWhile(at: number, test: RegExp): number {
    let i = at;
    while (i < this.src.length && test.test(this.src[i])) {
      i += 1;
    }
    return i;
  }

  /** One attribute at `at`, added to the node; where it ends. */
  readAttr(at: number, node: JsxNode): number {
    if (this.src[at] === "{") {
      // A spread: {...props}.
      return this.scanCode(at + 1, node.children) + 1;
    }
    const nameEnd = this.readWhile(at, ATTR_NAME);
    const name = this.src.slice(at, nameEnd);
    if (nameEnd === at) {
      return at + 1;
    }
    if (this.src[nameEnd] !== "=") {
      node.attrs.push({ end: nameEnd, name, start: at, value: true });
      return nameEnd;
    }
    const from = nameEnd + 1;
    if (this.src[from] === "{") {
      const close = this.scanCode(from + 1, node.children);
      const expr = this.src.slice(from + 1, close).trim();
      const plain = PLAIN.exec(expr);
      node.attrs.push(
        plain
          ? {
              end: close + 1,
              name,
              start: at,
              value: plain[1] ?? plain[2] ?? plain[3],
            }
          : { end: close + 1, expr, name, start: at }
      );
      return close + 1;
    }
    const end = this.src.indexOf(this.src[from], from + 1);
    node.attrs.push({
      end: end + 1,
      name,
      start: at,
      value: this.src.slice(from + 1, end),
    });
    return end + 1;
  }

  /** The children of an element from `at`, up to its closing tag. */
  readChildren(at: number, node: JsxNode | null, into: JsxChild[]): number {
    let i = at;
    while (i < this.src.length) {
      const ch = this.src[i];
      if (this.src.startsWith("</", i)) {
        const start = this.skipSpace(i + 2);
        const end = this.readWhile(start, NAME);
        if (node) {
          node.closeTag = { end, start };
        }
        return this.src.indexOf(">", end) + 1;
      }
      if (ch === "<") {
        i = this.readElement(i, into);
      } else if (ch === "{") {
        const close = this.scanCode(i + 1, into);
        const inner = this.src.slice(i + 1, close).trim();
        if (IDENT.test(inner)) {
          into.push({ ref: inner });
        }
        i = close + 1;
      } else {
        i += 1;
      }
    }
    return i;
  }

  /** The element (or fragment) that starts at `at`; where it ends. */
  readElement(at: number, into: JsxChild[]): number {
    if (this.src[at + 1] === ">") {
      return this.readChildren(at + 2, null, into);
    }
    const tagStart = at + 1;
    const tagEnd = this.readWhile(tagStart, NAME);
    const node: JsxNode = {
      attrs: [],
      attrsEnd: tagEnd,
      children: [],
      tag: this.src.slice(tagStart, tagEnd),
      tagEnd,
      tagStart,
    };
    into.push(node);
    let i = tagEnd;
    while (i < this.src.length) {
      const space = this.skipSpace(i);
      if (this.src.startsWith("/>", space)) {
        node.attrsEnd = i;
        return space + 2;
      }
      if (this.src[space] === ">") {
        node.attrsEnd = i;
        return this.readChildren(space + 1, node, node.children);
      }
      i = this.readAttr(space, node);
    }
    return i;
  }
}

const onlyNodes = (list: JsxChild[]): JsxNode[] => list.filter(isNode);

/**
 * Reads one prop of the props pattern from `from`, up to the comma that ends
 * it (or to `stop`), and returns where that is. The JSX in its default is put
 * in `found`.
 */
const readPropDefault = (
  reader: Reader,
  src: string,
  from: number,
  stop: number,
  found: JsxChild[]
): number => {
  let depth = 0;
  let before = "";
  let i = from;
  while (i < stop) {
    const ch = src[i];
    if (ch === "," && depth === 0) {
      return i;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      i = reader.skipString(i, found);
      before = '"';
    } else if (ch === "<" && reader.startsJsx(i, before, "")) {
      i = reader.readElement(i, found);
      before = ">";
    } else {
      depth += depthChange(ch);
      before = SPACE.test(ch) ? before : ch;
      i += 1;
    }
  }
  return stop;
};

/** The exported component `name` in `src`: its elements and its defaults. */
export const readComponent = (
  src: string,
  name: string
): JsxComponent | null => {
  const head = src.indexOf(`export function ${name}(`);
  if (head < 0) {
    return null;
  }
  const reader = new Reader(src);
  const open = src.indexOf("(", head);
  const ignored: JsxChild[] = [];
  const defaults = new Map<string, JsxNode[]>();
  const brace = reader.skipSpace(open + 1);
  let paramsEnd = reader.scanCode(open + 1, ignored);
  if (src[brace] === "{") {
    // Each `name = value` of the props, read for the JSX it starts as.
    let at = brace + 1;
    const patternEnd = reader.scanCode(at, []);
    while (at < patternEnd) {
      const start = reader.skipSpace(at);
      const nameEnd = reader.readWhile(start, WORD_CHAR);
      const found: JsxChild[] = [];
      const i = readPropDefault(reader, src, nameEnd, patternEnd, found);
      if (onlyNodes(found).length > 0) {
        defaults.set(src.slice(start, nameEnd), onlyNodes(found));
      }
      at = i + 1;
    }
    paramsEnd = reader.scanCode(patternEnd + 1, ignored);
  }
  const bodyOpen = src.indexOf("{", paramsEnd);
  const roots: JsxChild[] = [];
  reader.scanCode(bodyOpen + 1, roots);
  return { bodyStart: bodyOpen + 1, defaults, roots: onlyNodes(roots) };
};
