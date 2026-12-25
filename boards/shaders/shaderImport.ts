import {
  isShaderConfig,
  newLayerId,
  type ShaderConfig,
  type ShaderLayer,
  shaderMeta,
} from "./shaderConfig";

/**
 * A shader stack pasted in: from shaders.com, or copied out of this app.
 *
 * Takes the React code shaders.com copies (`<Shader><LinearGradient …/>…`),
 * which is the same `shaders/react` tree the board draws (shaderReact.ts
 * writes it back out), and JSON: this app's own stack (`{ layers: […] }`), or
 * a tree of `{ type | name, props, children }`. Every shader is checked
 * against the library, so a name it doesn't know is reported, not drawn as
 * nothing.
 */

export type ImportResult =
  | { config: ShaderConfig; ok: true }
  | { error: string; ok: false };

/** The wrapper every shaders.com tree sits in: not a layer of its own. */
const WRAPPER = "Shader";
const NODE_LISTS = ["layers", "components", "children", "nodes", "shaders"];
const NOT_PROPS = new Set(["id", "name", "type", "component", "children"]);

const plain = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

// ── JSON ────────────────────────────────────────────────────────────────

const nameOf = (node: Record<string, unknown>): string | null => {
  for (const key of ["name", "type", "component", "componentType"]) {
    const v = node[key];
    if (typeof v === "string" && v) {
      return v;
    }
  }
  return null;
};

const listIn = (value: unknown): unknown[] | null => {
  if (Array.isArray(value)) {
    return value;
  }
  if (!plain(value)) {
    return null;
  }
  for (const key of NODE_LISTS) {
    if (Array.isArray(value[key])) {
      return value[key] as unknown[];
    }
  }
  return nameOf(value) ? [value] : null;
};

const propsOfNode = (node: Record<string, unknown>) => {
  const given = node.props ?? node.properties;
  if (plain(given)) {
    return { ...given };
  }
  return Object.fromEntries(
    Object.entries(node).filter(
      ([k]) => !(NOT_PROPS.has(k) || k === "props" || k === "properties")
    )
  );
};

const layersOfJson = (nodes: unknown[]): ShaderLayer[] =>
  nodes.flatMap((node): ShaderLayer[] => {
    if (!plain(node)) {
      return [];
    }
    const name = nameOf(node);
    const children = listIn(node.children) ?? [];
    if (!name) {
      return [];
    }
    const inner = layersOfJson(children);
    if (name === WRAPPER) {
      return inner;
    }
    return [
      {
        ...(inner.length > 0 ? { children: inner } : {}),
        ...(node.enabled === false ? { enabled: false } : {}),
        id: newLayerId(),
        name,
        props: propsOfNode(node),
      },
    ];
  });

// ── JSX ─────────────────────────────────────────────────────────────────

const QUOTED_KEY = /([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g;
const SINGLE_QUOTED = /'((?:[^'\\]|\\.)*)'/g;
const TRAILING_COMMA = /,\s*([}\]])/g;
const TAG_START = /^<\/?([A-Za-z][\w.]*)/;
const ATTR_NAME = /^([A-Za-z_$][\w$-]*)/;
const SPACE = /\s/;

/** A JSX expression's value, when it is a literal: number, text, list, object. */
const literal = (expr: string): unknown => {
  const text = expr.trim();
  try {
    return JSON.parse(text);
  } catch {
    // A JS literal: unquoted keys, single quotes, trailing commas.
  }
  try {
    return JSON.parse(
      text
        .replace(SINGLE_QUOTED, (_, s: string) => JSON.stringify(s))
        .replace(QUOTED_KEY, '$1"$2":')
        .replace(TRAILING_COMMA, "$1")
    );
  } catch {
    return undefined;
  }
};

interface Tag {
  attrs: Record<string, unknown>;
  close: boolean;
  name: string;
  self: boolean;
}

/** The `{…}` starting at `at`, with what is nested in it, and where it ends. */
const braced = (src: string, at: number): { end: number; text: string } => {
  let depth = 0;
  let quote: string | null = null;
  for (let i = at; i < src.length; i += 1) {
    const ch = src[i];
    if (quote) {
      if (ch === "\\") {
        i += 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
    } else if (ch === "{") {
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        return { end: i + 1, text: src.slice(at + 1, i) };
      }
    }
  }
  return { end: src.length, text: src.slice(at + 1) };
};

/** One attribute at `from`, written into `attrs`; returns the index past it. */
const readAttr = (
  src: string,
  from: number,
  attrs: Record<string, unknown>
): number => {
  const name = ATTR_NAME.exec(src.slice(from))?.[1];
  if (!name) {
    return from + 1;
  }
  let i = from + name.length;
  if (src[i] !== "=") {
    attrs[name] = true;
    return i;
  }
  i += 1;
  const quote = src[i];
  if (quote === '"' || quote === "'") {
    const close = src.indexOf(quote, i + 1);
    attrs[name] = src.slice(i + 1, close < 0 ? undefined : close);
    return close < 0 ? src.length : close + 1;
  }
  if (quote === "{") {
    const { end, text } = braced(src, i);
    const value = literal(text);
    if (value !== undefined) {
      attrs[name] = value;
    }
    return end;
  }
  return i;
};

/** One tag's attributes, from just past its name to its `>`. */
const readAttrs = (
  src: string,
  from: number
): { attrs: Record<string, unknown>; end: number; self: boolean } => {
  const attrs: Record<string, unknown> = {};
  let i = from;
  while (i < src.length) {
    const ch = src[i] ?? "";
    if (ch === "/" && src[i + 1] === ">") {
      return { attrs, end: i + 2, self: true };
    }
    if (ch === ">") {
      return { attrs, end: i + 1, self: false };
    }
    i = SPACE.test(ch) ? i + 1 : readAttr(src, i, attrs);
  }
  return { attrs, end: src.length, self: false };
};

const tagsOf = (src: string): Tag[] => {
  const tags: Tag[] = [];
  let i = src.indexOf("<");
  while (i >= 0 && i < src.length) {
    const head = TAG_START.exec(src.slice(i));
    if (!head?.[1]) {
      i = src.indexOf("<", i + 1);
      continue;
    }
    const close = src[i + 1] === "/";
    const read = readAttrs(src, i + head[0].length);
    tags.push({ attrs: read.attrs, close, name: head[1], self: read.self });
    i = src.indexOf("<", read.end);
  }
  return tags;
};

/** The tags as a tree of layers; the Shader wrapper and React's own dropped. */
const layersOfJsx = (src: string): ShaderLayer[] => {
  const root: ShaderLayer[] = [];
  const open: ShaderLayer[][] = [root];
  const names: string[] = [];
  for (const tag of tagsOf(src)) {
    const into = open.at(-1) ?? root;
    const isLayer = tag.name !== WRAPPER && !tag.name.includes(".");
    if (tag.close) {
      if (names.at(-1) === tag.name) {
        names.pop();
        open.pop();
      }
      continue;
    }
    const { key: _key, style: _style, ...props } = tag.attrs;
    const layer: ShaderLayer = { id: newLayerId(), name: tag.name, props };
    if (isLayer) {
      into.push(layer);
    }
    if (!tag.self) {
      names.push(tag.name);
      if (isLayer) {
        layer.children = [];
        open.push(layer.children);
      } else {
        open.push(into);
      }
    }
  }
  const tidy = (layers: ShaderLayer[]): ShaderLayer[] =>
    layers.map(({ children, ...layer }) =>
      children && children.length > 0
        ? { ...layer, children: tidy(children) }
        : layer
    );
  return tidy(root);
};

// ── Both ────────────────────────────────────────────────────────────────

const unknownNames = (layers: ShaderLayer[], into: string[] = []) => {
  for (const layer of layers) {
    if (!shaderMeta(layer.name)) {
      into.push(layer.name);
    }
    unknownNames(layer.children ?? [], into);
  }
  return into;
};

const parseJson = (text: string): ShaderLayer[] | null => {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (isShaderConfig(value)) {
    return layersOfJson(value.layers);
  }
  const list = listIn(value);
  return list ? layersOfJson(list) : [];
};

export const importShader = (text: string): ImportResult => {
  const src = text.trim();
  if (!src) {
    return { error: "Paste a shader first.", ok: false };
  }
  const layers = parseJson(src) ?? (src.includes("<") ? layersOfJsx(src) : []);
  if (layers.length === 0) {
    return {
      error:
        "No shaders found. Paste the React code or JSON from shaders.com, or a stack copied here.",
      ok: false,
    };
  }
  const unknown = [...new Set(unknownNames(layers))];
  if (unknown.length > 0) {
    return {
      error: `Not in this app's shader library: ${unknown.join(", ")}.`,
      ok: false,
    };
  }
  return { config: { imageFit: "cover", layers }, ok: true };
};
