/**
 * A brand kit component's stylesheet written onto its elements as inline
 * styles, as a Framer code component wants them.
 *
 * Each rule is matched against the component's JSX. A rule that always
 * applies joins the element's style; one that depends on a state (:hover,
 * :focus-visible) or on an attribute the code sets (aria-current) is added
 * while that holds. A rule a style attribute cannot say (::placeholder,
 * @media) is given back as a small stylesheet.
 */
import {
  customProperties,
  type Declaration,
  needsSheet,
  parseSelector,
  parseSheet,
  type Rule,
  resolveVars,
  type Sheet,
  specificity,
  styleKey,
} from "./framerKitCss.js";
import {
  isNode,
  type JsxAttr,
  type JsxNode,
  readComponent,
} from "./framerKitJsx.js";
import {
  type Attr,
  all,
  type Chunk,
  type El,
  matchSelector,
  SPACES,
  stateId,
  WORD,
} from "./framerKitMatch.js";

export interface Inlined {
  /** Rules that stay a stylesheet, their values resolved. */
  leftover: string;
  /** The root's style while pointed at, where the kit sets one. */
  rootHover: Record<string, string>;
  /** The root's style at rest. */
  rootStyle: Record<string, string>;
  /** `const STYLES = { … }`. */
  styles: string;
  tsx: string;
  warnings: string[];
}

export interface InlineOptions {
  /** The root's tag can be changed by the wrapper (a button that is a link). */
  rootAs?: boolean;
}

const QUOTED = /"([^"]*)"|'([^']*)'|`([^`$]*)/g;

/** The words of a className's own strings: "a b", or the "a" in a ? `a ${b}` : "a". */
const classesOf = (attr: JsxAttr): string[] => {
  if (typeof attr.value === "string") {
    return attr.value.split(SPACES).filter(Boolean);
  }
  const words = [...(attr.expr ?? "").matchAll(QUOTED)].flatMap((found) =>
    (found[1] ?? found[2] ?? found[3] ?? "").split(SPACES)
  );
  return [...new Set(words.filter((word) => WORD.test(word)))];
};

interface Tree {
  bodyStart?: number;
  els: El[];
  root?: El;
}

/** The component's elements as a tree, defaults set where they are drawn. */
const readTree = (tsx: string, name: string): Tree => {
  const els: El[] = [];
  const component = readComponent(tsx, name);
  if (!component) {
    return { els };
  }
  const add = (node: JsxNode, parent: El | undefined, inBody: boolean): El => {
    const attrs = new Map<string, Attr>();
    let classes: string[] = [];
    for (const attr of node.attrs) {
      if (attr.name === "className") {
        classes = classesOf(attr);
      } else {
        attrs.set(attr.name, { expr: attr.expr, value: attr.value });
      }
    }
    const el: El = {
      attrs,
      children: [],
      chunks: [],
      classes,
      id: `e${els.length}`,
      inBody,
      keyExpr: attrs.get("key")?.expr ?? parent?.keyExpr,
      node,
      parent,
      stateful: false,
      tag: node.tag === node.tag.toLowerCase() ? node.tag : "",
    };
    els.push(el);
    parent?.children.push(el);
    for (const child of node.children) {
      // A prop drawn here: its default's elements are this one's children.
      const held = isNode(child)
        ? [child]
        : (component.defaults.get(child.ref) ?? []);
      for (const inner of held) {
        add(inner, el, inBody && isNode(child));
      }
    }
    return el;
  };
  const roots = component.roots.map((node) => add(node, undefined, true));
  return { bodyStart: component.bodyStart, els, root: roots[0] };
};

/** Declarations as a style object's entries, a later one moving to the end. */
const toStyle = (
  declarations: Declaration[],
  vars: Map<string, string>
): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const { prop, value } of declarations) {
    if (!prop.startsWith("--")) {
      const key = styleKey(prop);
      delete out[key];
      const resolved = resolveVars(value, vars);
      // A variable nothing here sets (Base UI's own, at run time) has no value.
      if (!resolved.includes("var(--")) {
        out[key] = resolved;
      }
    }
  }
  return out;
};

const RUNTIME = `/** Styles joined in order; a later one wins, as in a stylesheet. */
function sx(...parts: any[]): any {
    const out: any = {}
    for (const part of parts) {
        if (!part) continue
        for (const key in part) {
            delete out[key]
            out[key] = part[key]
        }
    }
    return out
}

/** What a stylesheet's :hover and :focus would know, held as state. */
function useKitStates(): [Record<string, boolean>, (id: string) => any] {
    const [held, setHeld] = React.useState<Record<string, boolean>>({})
    const put = (key: string, value: boolean) =>
        setHeld(prev => (Boolean(prev[key]) === value ? prev : { ...prev, [key]: value }))
    const on = (id: string) => ({
        onMouseEnter: () => put(id + ":hover", true),
        onMouseLeave: () => {
            put(id + ":hover", false)
            put(id + ":active", false)
        },
        onMouseDown: () => put(id + ":active", true),
        onMouseUp: () => put(id + ":active", false),
        onFocus: (event: any) => {
            let seen = true
            try {
                seen = event.target.matches(":focus-visible")
            } catch (error) {
                seen = true
            }
            put(id + ":focus", true)
            put(id + ":focus-visible", seen)
        },
        onBlur: (event: any) => {
            if (event.currentTarget.contains(event.relatedTarget)) return
            put(id + ":focus", false)
            put(id + ":focus-visible", false)
        },
    })
    return [held, on]
}

/** What the Framer wrapper changes on the root: its style, tag and attributes. */
const KitOverride = React.createContext<any>({})`;

export const INLINE_RUNTIME = RUNTIME;

interface Edit {
  at: number;
  end: number;
  text: string;
}

const applyEdits = (text: string, edits: Edit[]): string => {
  const merged = new Map<string, Edit>();
  for (const edit of edits) {
    const key = `${edit.at}:${edit.end}`;
    const had = merged.get(key);
    merged.set(key, had ? { ...had, text: `${had.text}${edit.text}` } : edit);
  }
  let out = text;
  for (const edit of [...merged.values()].sort(
    (a, b) => b.at - a.at || b.end - a.end
  )) {
    out = `${out.slice(0, edit.at)}${edit.text}${out.slice(edit.end)}`;
  }
  return out;
};

type Warn = (message: string) => void;

/** A rule kept as a stylesheet rule for `selectors`, its values resolved. */
const sheetRule = (
  rule: Rule,
  selectors: string[],
  vars: Map<string, string>
): string => {
  const lines = rule.declarations
    .filter(({ prop }) => !prop.startsWith("--"))
    .map(({ prop, value }) => `${prop}: ${resolveVars(value, vars)};`);
  return `${selectors.join(", ")} { ${lines.join(" ")} }`;
};

/**
 * Each rule put on the elements it matches, as a chunk of their style. What
 * a style attribute cannot say is given back, to stay a stylesheet.
 */
const matchSheet = (
  sheet: Sheet,
  els: El[],
  vars: Map<string, string>,
  warn: Warn
): string[] => {
  // A style attribute wins over a stylesheet, so what stays in one must insist.
  const leftover = sheet.blocks.map((block) => {
    const resolved = resolveVars(block, vars);
    return block.startsWith("@media")
      ? resolved.replaceAll(";", " !important;")
      : resolved;
  });
  for (const [order, rule] of sheet.rules.entries()) {
    const kept = rule.selectors.filter(needsSheet);
    if (kept.length > 0) {
      leftover.push(sheetRule(rule, kept, vars));
    }
    for (const selector of rule.selectors.filter((s) => !needsSheet(s))) {
      const parsed = parseSelector(selector);
      const weight = specificity(selector);
      for (const el of els) {
        const conds = matchSelector(el, parsed, warn);
        if (conds) {
          el.chunks.push({
            conds,
            declarations: rule.declarations,
            order,
            weight,
          });
        }
      }
    }
  }
  return leftover;
};

/** Names each style object once; gives the code that refers to it. */
const namerOf =
  (named: Map<string, string>) =>
  (style: Record<string, string>): string => {
    const json = JSON.stringify(style);
    const key = named.get(json) ?? `s${named.size}`;
    named.set(json, key);
    return `STYLES.${key}`;
  };

/** The style of the chunks that always hold, or that hold under `cond` alone. */
const styleWhen = (
  sorted: Chunk[],
  vars: Map<string, string>,
  cond?: string
): Record<string, string> => {
  const holds = (chunk: Chunk): boolean =>
    cond === undefined
      ? chunk.conds.length === 0
      : chunk.conds.length === 1 && chunk.conds[0] === cond;
  return toStyle(
    sorted.filter(holds).flatMap((chunk) => chunk.declarations),
    vars
  );
};

/** An element's chunks as the arguments of sx(), in the order they apply. */
const styleArgs = (
  el: El,
  sorted: Chunk[],
  vars: Map<string, string>,
  ref: (style: Record<string, string>) => string,
  warn: Warn
): string[] => {
  const groups: { declarations: Declaration[]; when: string }[] = [];
  for (const chunk of sorted) {
    const when = all(chunk.conds);
    const last = groups.at(-1);
    if (last && last.when === when) {
      last.declarations.push(...chunk.declarations);
    } else {
      groups.push({ declarations: [...chunk.declarations], when });
    }
  }
  const args: string[] = [];
  for (const { declarations, when } of groups) {
    const style = toStyle(declarations, vars);
    if (Object.keys(style).length === 0) {
      continue;
    }
    if (!el.inBody && when.includes("kitSt[")) {
      warn(`a state's style on a default <${el.tag}> is left out`);
      continue;
    }
    args.push(when ? `${when} && ${ref(style)}` : ref(style));
  }
  return args;
};

/** The style the element's own code sets, which comes after the sheet's. */
const ownStyle = (existing: JsxAttr | undefined): string[] =>
  existing?.expr ? [`(${existing.expr})`] : [];

/** The edits that write an element's style, and its state handlers. */
const styleEdits = (
  el: El,
  args: string[],
  existing: JsxAttr | undefined,
  isRoot: boolean
): Edit[] => {
  const edits: Edit[] = [];
  if (el.inBody && (el.stateful || isRoot)) {
    const at = el.node.tagEnd;
    edits.push({ at, end: at, text: ` {...kitOn(${stateId(el)})}` });
  }
  if (args.length === 0) {
    return edits;
  }
  const style = `style={sx(${args.join(", ")})}`;
  if (existing) {
    edits.push({ at: existing.start, end: existing.end, text: style });
  } else {
    const at = el.node.attrsEnd;
    edits.push({ at, end: at, text: ` ${style}` });
  }
  return edits;
};

/** The root takes the wrapper's attributes and, where asked, its tag. */
const rootEdits = (el: El, rootAs?: boolean): Edit[] => {
  const at = el.node.attrsEnd;
  const edits: Edit[] = [{ at, end: at, text: " {...kit.attrs}" }];
  if (rootAs && el.tag) {
    edits.push({ at: el.node.tagStart, end: el.node.tagEnd, text: "KitRoot" });
    if (el.node.closeTag) {
      edits.push({
        at: el.node.closeTag.start,
        end: el.node.closeTag.end,
        text: "KitRoot",
      });
    }
  }
  return edits;
};

/**
 * The custom properties an element sees. They inherit: a table cell that
 * sets a tint gives it to the tag inside, and to no other cell's.
 */
const scopeOf = (
  el: El,
  sorted: Chunk[],
  vars: Map<string, string>
): Map<string, string> => {
  const scope = new Map(el.parent?.scope ?? vars);
  for (const chunk of sorted.filter((c) => c.conds.length === 0)) {
    for (const { prop, value } of chunk.declarations) {
      if (prop.startsWith("--")) {
        scope.set(prop, value);
      }
    }
  }
  el.scope = scope;
  return scope;
};

/** The component's code with its stylesheet written onto its elements. */
export const inlineStyles = (
  tsx: string,
  css: string,
  name: string,
  options: InlineOptions = {}
): Inlined => {
  const warnings: string[] = [];
  const warn = (message: string) => {
    if (!warnings.includes(message)) {
      warnings.push(message);
    }
  };
  const { bodyStart, els, root } = readTree(tsx, name);
  const sheet = parseSheet(css);
  const vars = customProperties(sheet);
  const leftover = matchSheet(sheet, els, vars, warn);
  const named = new Map<string, string>();
  const ref = namerOf(named);

  const edits: Edit[] = [];
  let rootStyle: Record<string, string> = {};
  let rootHover: Record<string, string> = {};
  for (const el of els) {
    const isRoot = el === root;
    const sorted = [...el.chunks].sort(
      (a, b) => a.weight - b.weight || a.order - b.order
    );
    const scope = scopeOf(el, sorted, vars);
    const args = styleArgs(el, sorted, scope, ref, warn);
    const existing = el.node.attrs.find((attr) => attr.name === "style");
    args.push(...ownStyle(existing));
    if (isRoot) {
      const hover = `kitSt[${stateId(el)} + ":hover"]`;
      rootStyle = styleWhen(sorted, scope);
      rootHover = styleWhen(sorted, scope, hover);
      args.push("kit.style", `${hover} && kit.hover`);
    }
    edits.push(...styleEdits(el, args, existing, isRoot));
    if (isRoot) {
      edits.push(...rootEdits(el, options.rootAs));
    }
  }
  if (bodyStart === undefined) {
    warn("the component's function was not found");
  } else {
    const at = bodyStart;
    const as =
      options.rootAs && root
        ? `\n  const KitRoot = kit.as || "${root.tag}";`
        : "";
    edits.push({
      at,
      end: at,
      text: `\n  const [kitSt, kitOn] = useKitStates();\n  const kit = React.useContext(KitOverride);${as}`,
    });
  }

  const lines = [...named.entries()].map(
    ([json, key]) => `    ${key}: ${json},`
  );
  return {
    leftover: leftover.join("\n"),
    rootHover,
    rootStyle,
    styles: `const STYLES = {\n${lines.join("\n")}\n}`,
    tsx: applyEdits(tsx, edits),
    warnings,
  };
};
