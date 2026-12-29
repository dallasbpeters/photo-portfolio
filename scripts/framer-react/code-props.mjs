/** Reads a code file's property controls as plain prop types and defaults. */
import {
  keyOf,
  literal,
  objectEntries,
  objectMap,
  parseCode,
  print,
} from "./ast.mjs";

const TYPES = {
  Boolean: "boolean",
  BorderRadius: "string | number",
  BoxShadow: "string",
  Color: "string",
  ComponentInstance: "React.ReactNode",
  Date: "string",
  EventHandler: "(...args: any[]) => void",
  File: "string",
  Font: "React.CSSProperties",
  Image: "string",
  Link: "string",
  Number: "number",
  Padding: "string | number",
  ResponsiveImage: "{ src: string; srcSet?: string; alt?: string }",
  RichText: "React.ReactNode",
  String: "string",
  Transition: "Record<string, unknown>",
};
const BORDER =
  "{ borderColor?: string; borderStyle?: string; borderWidth?: number; borderTopWidth?: number; borderRightWidth?: number; borderBottomWidth?: number; borderLeftWidth?: number }";
/** Hints that only make sense in Framer's side panel. */
const EDITOR_WORDS =
  /framer|cms|canvas|panel|breakpoint|connect|preview|layer|variable/i;
const WEIGHTS = {
  Black: 900,
  Bold: 700,
  "Extra Bold": 800,
  ExtraBold: 800,
  Extralight: 200,
  Light: 300,
  Medium: 500,
  Regular: 400,
  "Semi Bold": 600,
  Semibold: 600,
  Thin: 100,
};

const kindOf = (control) =>
  print(
    objectMap(control).get("type") ?? { name: "", type: "Identifier" }
  ).replace(/^ControlType\./, "");

/** The control's kind, such as `Color`, for every prop. */
export const codeKinds = (controls) =>
  new Map(
    objectEntries(controls).map(([name, control]) => [name, kindOf(control)])
  );

const typeOf = (control) => {
  const parts = objectMap(control);
  const kind = kindOf(control);
  if (kind === "Border") {
    return BORDER;
  }
  if (kind === "Enum") {
    const { ok, value } = literal(parts.get("options"));
    return ok
      ? value.map((option) => JSON.stringify(option)).join(" | ")
      : "string";
  }
  if (kind === "Object") {
    return `{ ${fieldLines(parts.get("controls")).join(" ")} }`;
  }
  if (kind === "Array") {
    const inner = typeOf(parts.get("control") ?? parts.get("propertyControl"));
    return `Array<${inner.replace(/^\{/, "{ id?: string;")}>`;
  }
  return TYPES[kind] ?? "any";
};

const fieldLines = (controls) =>
  objectEntries(controls)
    .filter(([, control]) => control.type === "ObjectExpression")
    .map(([name, control]) => {
      const { ok, value } = literal(objectMap(control).get("description"));
      const note =
        ok && typeof value === "string" && !EDITOR_WORDS.test(value)
          ? `/** ${value.replace(/\s+/g, " ").replace(/\*\//g, "")} */\n`
          : "";
      const key = /^[\w$]+$/.test(name) ? name : JSON.stringify(name);
      return `${note}${key}?: ${typeOf(control)};\n`;
    });

/** What Framer uses for a font control that names no font. */
const FAMILIES = {
  monospace: '"Fragment Mono", monospace',
  "sans-serif": '"Inter", sans-serif',
};

/** Framer's font value, `{ variant: "Medium" }`, says its weight in words. */
const plainFont = (node, kind) => {
  const { ok, value } = literal(node);
  if (!(ok && value)) {
    return print(node);
  }
  const { fontFamily = FAMILIES[kind], variant, ...rest } = value;
  const weight = WEIGHTS[variant];
  const out = {
    ...(fontFamily ? { fontFamily } : {}),
    ...(weight ? { fontWeight: weight } : {}),
    ...rest,
  };
  return JSON.stringify(out);
};

const defaultOf = (control) => {
  const parts = objectMap(control);
  const kind = kindOf(control);
  const own = parts.get("defaultValue");
  if (kind === "Object" && parts.has("controls")) {
    // What the group sets wins over what each control in it sets.
    const inner = defaultsObject(parts.get("controls"));
    const all =
      own?.type === "ObjectExpression"
        ? withMore(print(own), parseCode(inner))
        : inner;
    if (own && own.type !== "ObjectExpression") {
      return print(own);
    }
    return all === "{}" ? "" : all;
  }
  if (!own) {
    return "";
  }
  return kind === "Font"
    ? plainFont(own, literal(parts.get("defaultFontType")).value)
    : print(own);
};

const defaultsObject = (controls) => {
  const lines = objectEntries(controls)
    .filter(([, control]) => control.type === "ObjectExpression")
    .map(([name, control]) => [name, defaultOf(control)])
    .filter(([, value]) => value !== "" && value !== "undefined")
    .map(
      ([name, value]) =>
        `${/^[\w$]+$/.test(name) ? name : JSON.stringify(name)}: ${value}`
    );
  return lines.length > 0 ? `{ ${lines.join(", ")} }` : "{}";
};

/** Adds the defaults that a control doesn't set. */
const withMore = (defaults, more) => {
  const set = defaults === "{}" ? "" : defaults.slice(1, -1);
  const known = new Set(
    objectEntries(parseCode(defaults)).map(([name]) => name)
  );
  const extra = objectEntries(more)
    .filter(([name]) => !known.has(name))
    .map(([name, value]) => `${name}: ${print(value)}`)
    .join(", ");
  return extra ? `{ ${extra}, ${set} }` : defaults;
};

/** The prop interface body and the defaults for one component's controls. */
export const readCodeProps = (controls, more) => ({
  defaults: withMore(defaultsObject(controls), more),
  fields: fieldLines(controls).join(""),
  names: (controls?.properties ?? [])
    .filter((property) => property.type === "ObjectProperty")
    .map(keyOf),
});
