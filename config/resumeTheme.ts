import { findFont } from "./theme.ts";

/**
 * A resume's styles: rule name -> its properties. A node in the layout names
 * a rule; this says what the rule looks like.
 *
 * A property is a CSS property in camelCase. A number is in points (1pt is
 * 1/72 inch) for a length, and bare for the few properties with no unit. The
 * editor's controls are worked out from each value (resumeControls.ts), so a
 * property added here gets a control with no other change.
 *
 * `fontFamily` holds the id of one of the app's own faces (config/theme.ts),
 * or a generic name. Only the properties listed here are kept, so a stored
 * theme cannot put the sheet over the page around it.
 */

export type ResumeToken = number | string;
export type ResumeRule = Record<string, ResumeToken>;
export type ResumeTheme = Record<string, ResumeRule>;

/** The rule the sheet itself is drawn with. */
export const PAGE_RULE = "page";

type Kind = "length" | "number" | "color" | "choice" | "font" | "text";

export interface ResumeProperty {
  choices?: string[];
  kind: Kind;
  /** For a number control: lowest, highest, step. */
  range?: [number, number, number];
}

const length = (min: number, max: number, step = 0.5): ResumeProperty => ({
  kind: "length",
  range: [min, max, step],
});
const choice = (...choices: string[]): ResumeProperty => ({
  choices,
  kind: "choice",
});
const SPACE = length(0, 144);
const SIZE = length(0, 800, 1);
const COLOR: ResumeProperty = { kind: "color" };
const LINE = choice("solid", "dashed", "dotted", "none");

/** Every property a rule may hold, and the control it gets. */
export const RESUME_PROPERTIES: Record<string, ResumeProperty> = {
  alignItems: choice("stretch", "flex-start", "center", "flex-end", "baseline"),
  alignSelf: choice("auto", "stretch", "flex-start", "center", "flex-end"),
  backgroundColor: COLOR,
  borderBottomColor: COLOR,
  borderBottomStyle: LINE,
  borderBottomWidth: length(0, 24, 0.25),
  borderColor: COLOR,
  borderLeftColor: COLOR,
  borderLeftStyle: LINE,
  borderLeftWidth: length(0, 24, 0.25),
  borderRadius: length(0, 200),
  borderStyle: LINE,
  borderTopColor: COLOR,
  borderTopStyle: LINE,
  borderTopWidth: length(0, 24, 0.25),
  borderWidth: length(0, 24, 0.25),
  color: COLOR,
  columnGap: SPACE,
  display: choice("flex", "block", "inline", "none"),
  flexBasis: SIZE,
  flexDirection: choice("row", "column", "row-reverse", "column-reverse"),
  flexGrow: { kind: "number", range: [0, 12, 1] },
  flexShrink: { kind: "number", range: [0, 12, 1] },
  flexWrap: choice("nowrap", "wrap"),
  fontFamily: { kind: "font" },
  fontSize: length(4, 200, 0.25),
  fontStyle: choice("normal", "italic"),
  fontWeight: { kind: "number", range: [100, 900, 100] },
  gap: SPACE,
  height: SIZE,
  justifyContent: choice(
    "flex-start",
    "center",
    "flex-end",
    "space-between",
    "space-around"
  ),
  letterSpacing: length(-4, 24, 0.05),
  lineHeight: { kind: "number", range: [0.8, 3, 0.05] },
  marginBottom: SPACE,
  marginLeft: SPACE,
  marginRight: SPACE,
  marginTop: SPACE,
  maxWidth: SIZE,
  minWidth: SIZE,
  objectFit: choice("cover", "contain"),
  opacity: { kind: "number", range: [0, 1, 0.05] },
  paddingBottom: SPACE,
  paddingLeft: SPACE,
  paddingRight: SPACE,
  paddingTop: SPACE,
  rowGap: SPACE,
  textAlign: choice("left", "center", "right", "justify"),
  textDecoration: choice("none", "underline"),
  textTransform: choice("none", "uppercase", "lowercase", "capitalize"),
  width: SIZE,
};

export const RESUME_PROPERTY_NAMES = Object.keys(RESUME_PROPERTIES).sort();

/** Generic faces a resume may name, beside the app's own. */
export const GENERIC_FONTS: Record<string, string> = {
  mono: "ui-monospace, Menlo, monospace",
  sans: "Arial, Helvetica, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
};

const HEX = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i;
const RULE = /^[a-z][a-zA-Z0-9-]{0,39}$/;
const MAX_RULES = 120;

const cleanNumber = (value: unknown, property: ResumeProperty) => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return;
  }
  const [min, max] = property.range ?? [0, 1000, 1];
  return Math.min(max, Math.max(min, Math.round(value * 100) / 100));
};

const cleanToken = (
  value: unknown,
  property: ResumeProperty
): ResumeToken | undefined => {
  switch (property.kind) {
    case "length":
    case "number":
      return cleanNumber(value, property);
    case "color":
      return typeof value === "string" && HEX.test(value)
        ? value.toLowerCase()
        : undefined;
    case "choice":
      return property.choices?.find((c) => c === value);
    case "font":
      return typeof value === "string" &&
        (value in GENERIC_FONTS || findFont(value))
        ? value
        : undefined;
    default:
      return;
  }
};

const cleanRule = (value: unknown): ResumeRule => {
  const rule: ResumeRule = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return rule;
  }
  for (const [name, raw] of Object.entries(value)) {
    const property = RESUME_PROPERTIES[name];
    const token = property ? cleanToken(raw, property) : undefined;
    if (token !== undefined) {
      rule[name] = token;
    }
  }
  return rule;
};

/** A stored or posted theme, keeping only what is well formed. */
export const cleanResumeTheme = (value: unknown): ResumeTheme => {
  const theme: ResumeTheme = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return theme;
  }
  for (const [name, raw] of Object.entries(value).slice(0, MAX_RULES)) {
    if (RULE.test(name)) {
      theme[name] = cleanRule(raw);
    }
  }
  return theme;
};

/** A font token as a CSS font-family value. */
export const resumeFontStack = (token: ResumeToken): string =>
  GENERIC_FONTS[String(token)] ??
  findFont(String(token))?.stack ??
  GENERIC_FONTS.sans ??
  "sans-serif";

const cssValue = (name: string, token: ResumeToken): string | number => {
  const property = RESUME_PROPERTIES[name];
  if (property?.kind === "font") {
    return resumeFontStack(token);
  }
  return property?.kind === "length" && typeof token === "number"
    ? `${token}pt`
    : token;
};

/** A rule as a React style object, lengths in points. */
export const ruleCss = (
  rule: ResumeRule | undefined
): Record<string, string | number> => {
  const css: Record<string, string | number> = {};
  for (const [name, token] of Object.entries(rule ?? {})) {
    if (name in RESUME_PROPERTIES) {
      css[name] = cssValue(name, token);
    }
  }
  return css;
};

/** The ids of the app's faces a theme uses, to load before drawing. */
export const themeFontIds = (theme: ResumeTheme): string[] => {
  const ids = new Set<string>();
  for (const rule of Object.values(theme)) {
    const token = rule.fontFamily;
    if (typeof token === "string" && findFont(token)) {
      ids.add(token);
    }
  }
  return [...ids];
};

/** The value a property starts at when it is added to a rule. */
export const startingToken = (name: string): ResumeToken => {
  const property = RESUME_PROPERTIES[name];
  switch (property?.kind) {
    case "color":
      return "#111111";
    case "choice":
      return property.choices?.[0] ?? "";
    case "font":
      return "sans";
    case "number":
      return name === "fontWeight" ? 400 : 1;
    default:
      return name === "fontSize" ? 10 : 0;
  }
};
