/** Framer's text settings, `--framer-font-size` and the like, as plain CSS. */
import { literal, parse, topLevel } from "./ast.mjs";
import { parseCss, printRule } from "./css.mjs";
import { kebab, uniqueNames } from "./names.mjs";

const RENAMED = {
  "font-family": "font-family",
  "font-open-type-features": "font-feature-settings",
  "font-size": "font-size",
  "font-style": "font-style",
  "font-variation-axes": "font-variation-settings",
  "font-weight": "font-weight",
  "letter-spacing": "letter-spacing",
  "line-height": "line-height",
  "text-alignment": "text-align",
  "text-background-color": "background-color",
  "text-background-padding": "padding",
  "text-background-radius": "border-radius",
  "text-color": "color",
  "text-decoration": "text-decoration-line",
  "text-transform": "text-transform",
  "text-wrap": "text-wrap",
  "text-wrap-override": "text-wrap",
};
/** Values that only repeat what a browser does anyway. */
const NOTHING = new Set([
  "font-feature-settings: normal",
  "font-style: normal",
  "font-variation-settings: normal",
  "padding: 0px",
  "border-radius: 0px",
  "text-align: start",
  "text-decoration-line: none",
  "text-transform: none",
]);

const cleanValue = (name, value) => {
  if (name === "font-family") {
    return String(value).replace(/"[^"]* Placeholder",\s*/g, "");
  }
  if (name === "font-size") {
    return String(value).replace(
      /^calc\(var\(--framer-root-font-size, 1rem\) \* ([\d.]+)\)$/,
      "$1rem"
    );
  }
  return String(value).replace(/\s*\/\*.*?\*\/\s*$/, "");
};

/**
 * Plain declarations for a set of Framer text variables. `part` picks a
 * sub-style that Framer keeps beside the main one: `code-`, `link-` and so on.
 */
export const textDeclarations = (entries, part = "") => {
  const out = new Map();
  for (const [name, value] of entries) {
    if (!name.startsWith("--")) {
      if (!["position", "content"].includes(name)) {
        out.set(name, cleanValue(name, value));
      }
      continue;
    }
    const plain = name.startsWith(`--framer-${part}`)
      ? RENAMED[name.slice(9 + part.length)]
      : undefined;
    if (plain && value !== undefined) {
      out.set(plain, cleanValue(plain, value));
    }
  }
  return out;
};

export const withoutNothing = (declarations) =>
  new Map(
    [...declarations].filter(
      ([name, value]) => !NOTHING.has(`${name}: ${value}`)
    )
  );

/** What Framer's own stylesheet gives text that has no text style. */
export const TEXT_DEFAULTS = new Map([
  ["font-family", "Inter, sans-serif"],
  ["font-size", "16px"],
  ["font-weight", "400"],
  ["line-height", "1.2em"],
  ["color", "#000"],
]);

export const paragraphSpacing = (entries) => {
  const found = [...entries].find(
    ([name]) => name === "--framer-paragraph-spacing"
  );
  return found && !/^0(px)?$/.test(String(found[1])) ? String(found[1]) : "";
};

const PARTS = { a: "link-", blockquote: "blockquote-", code: "code-" };

/** One text style out of its compiled file. */
export const readTextStyle = (source, name) => {
  const rules = (
    literal(topLevel(parse(source)).get("css")).value ?? []
  ).flatMap((css) => parseCss(css));
  const [first] = rules;
  const [framerClass] = first.selectors[0].match(/framer-styles-preset-[\w-]+/);
  const tag = first.selectors.at(-1).match(/\s([a-z]+\d?)$/)?.[1] ?? "p";
  return { framerClass, name, rules, tag };
};

export const nameTextStyles = (styles) => {
  const unique = uniqueNames([], "-");
  return new Map(
    styles.map((style) => [
      style.framerClass,
      { ...style, className: unique(`text-${kebab(style.name || style.tag)}`) },
    ])
  );
};

const pseudoOf = (rule) =>
  rule.selectors[0].match(/(::?(?:before|after|hover))$/)?.[1] ?? "";

/** The text style as rules for a selector of your choice. */
export const textStyleRules = (style, selector, color) => {
  const part = PARTS[style.tag] ?? "";
  const rules = style.rules.map((rule) => {
    const pseudo = pseudoOf(rule);
    const declarations = pseudo
      ? new Map(rule.declarations)
      : textDeclarations(rule.declarations, part);
    for (const [name, value] of declarations) {
      declarations.set(name, color(value));
    }
    if (rule.media) {
      // A screen size only needs the lines that it changes.
      const base = textDeclarations(style.rules[0].declarations, part);
      for (const [name, value] of declarations) {
        if (base.has(name) && color(base.get(name)) === value) {
          declarations.delete(name);
        }
      }
    }
    return {
      declarations: rule.media ? declarations : withoutNothing(declarations),
      media: rule.media,
      selector: `${selector}${pseudo}`,
    };
  });
  const [base] = style.rules;
  const spacing = paragraphSpacing(base.declarations);
  if (part === "link-") {
    const hover = textDeclarations(base.declarations, "link-hover-");
    if (hover.size > 0) {
      for (const [name, value] of hover) {
        hover.set(name, color(value));
      }
      rules.push({
        declarations: hover,
        media: "",
        selector: `${selector}:hover`,
      });
    }
  }
  if (style.tag === "blockquote") {
    rules[0].declarations.set("position", "relative");
  }
  return { rules, spacing };
};

/** Prints rules, keeping the ones for the same screen width together. */
export const printRules = (rules) =>
  rules
    .map(({ declarations, media, selector }) => {
      const text = printRule(selector, declarations, media ? "  " : "");
      const plain = media.replace(" and (min-width: 0px)", "");
      return media && text ? `${plain} {\n${text}}\n` : text;
    })
    .filter(Boolean)
    .join("\n");

/** `.text-heading-1 { … }` for every text style. */
export const textStylesCss = (styles, color) =>
  [...styles.values()]
    .map((style) => {
      const { rules } = textStyleRules(style, `.${style.className}`, color);
      // Text styles set their own space, so a site's own margins stay out.
      if (!["a", "code"].includes(style.tag)) {
        rules[0].declarations = new Map([
          ["margin", "0"],
          ...rules[0].declarations,
        ]);
      }
      return printRules(rules);
    })
    .join("\n");
