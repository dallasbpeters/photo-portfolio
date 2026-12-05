/**
 * The CSS a drawn page actually uses, lifted out of the running app.
 *
 * The app's stylesheet is one large bundle whose file name changes on every
 * deploy, so a published page cannot link to it: it would break on the next
 * deploy and carry thousands of unrelated rules. Instead the page is drawn
 * into the live document and every rule that matches something in it is
 * kept, with the at-rules around them (@media, @layer, @supports), the
 * @font-face rules for the families it is set in, the @keyframes its
 * animations name, and the custom properties declared on :root.
 *
 * Stylesheets on another origin (font services) cannot be read, so they are
 * returned as addresses to link to instead.
 */

export interface CollectedCss {
  css: string;
  stylesheets: string[];
}

/** States and parts no static match can see; the base element still counts. */
const DYNAMIC =
  /::?(?:hover|focus-visible|focus-within|focus|active|visited|checked|disabled|placeholder-shown|before|after|placeholder|marker|selection|backdrop|-webkit-[\w-]+|-moz-[\w-]+)(?:\([^)]*\))?/g;
const GLOBAL = /^(?::root|html|\*)$/;
const QUOTES = /["']/g;
const DANGLING_COMBINATOR = /[>+~,]$/;

const stripDynamic = (selector: string): string => {
  const stripped = selector.replace(DYNAMIC, "").trim();
  return stripped === "" || DANGLING_COMBINATOR.test(stripped) ? "*" : stripped;
};

const matchesOne = (root: Element, selector: string): boolean => {
  try {
    const base = stripDynamic(selector);
    return root.matches(base) || root.querySelector(base) !== null;
  } catch {
    return false;
  }
};

/** Whole first, so a list inside :is() or :where() is not cut apart. */
const matchesIn = (root: Element, selectorText: string): boolean =>
  matchesOne(root, selectorText) ||
  selectorText.split(",").some((part) => {
    const selector = part.trim();
    if (GLOBAL.test(selector) || selector.startsWith(":root")) {
      return true;
    }
    return matchesOne(root, selector);
  });

const familyNames = (value: string): string[] =>
  value
    .split(",")
    .map((name) => name.replace(QUOTES, "").trim().toLowerCase())
    .filter(Boolean);

interface Usage {
  animations: Set<string>;
  fonts: Set<string>;
}

const usageOf = (root: Element): Usage => {
  const fonts = new Set<string>();
  const animations = new Set<string>();
  for (const el of [root, ...root.querySelectorAll("*")]) {
    const style = getComputedStyle(el);
    for (const name of familyNames(style.fontFamily)) {
      fonts.add(name);
    }
    for (const name of style.animationName.split(",")) {
      if (name.trim() && name.trim() !== "none") {
        animations.add(name.trim());
      }
    }
  }
  return { animations, fonts };
};

/**
 * An imported sheet's rules. One from another site (a font service's) can't
 * be read: collectCss links it instead (importedLinks).
 */
const keepImport = (
  rule: CSSImportRule,
  root: Element,
  usage: Usage
): string => {
  try {
    return rule.styleSheet
      ? keepAll(rule.styleSheet.cssRules, root, usage)
      : "";
  } catch {
    return "";
  }
};

/** The sheets `rules` imports from other sites, which can't be read. */
const importedLinks = (rules: CSSRuleList): string[] =>
  [...rules].flatMap((rule) => {
    if (!(rule instanceof CSSImportRule)) {
      return [];
    }
    try {
      return rule.styleSheet?.cssRules ? [] : [rule.href];
    } catch {
      return [rule.href];
    }
  });

/** @media, @supports, @container and @layer blocks: kept with only the rules inside them that are. */
const keepGroup = (rule: CSSRule, root: Element, usage: Usage): string => {
  let prelude = "";
  if (rule instanceof CSSMediaRule) {
    prelude = `@media ${rule.conditionText}`;
  } else if (rule instanceof CSSSupportsRule) {
    prelude = `@supports ${rule.conditionText}`;
  } else if (rule instanceof CSSContainerRule) {
    prelude = `@container ${rule.containerName ? `${rule.containerName} ` : ""}${rule.containerQuery}`;
  } else if (rule instanceof CSSLayerBlockRule) {
    prelude = `@layer ${rule.name}`;
  } else {
    return "";
  }
  const inner = keepAll((rule as CSSGroupingRule).cssRules, root, usage);
  return inner ? `${prelude}{${inner}}` : "";
};

const keep = (rule: CSSRule, root: Element, usage: Usage): string => {
  if (rule instanceof CSSStyleRule) {
    return matchesIn(root, rule.selectorText) ? rule.cssText : "";
  }
  if (rule instanceof CSSFontFaceRule) {
    const family = familyNames(rule.style.getPropertyValue("font-family"));
    return family.some((name) => usage.fonts.has(name)) ? rule.cssText : "";
  }
  if (rule instanceof CSSKeyframesRule) {
    return usage.animations.has(rule.name) ? rule.cssText : "";
  }
  if (rule instanceof CSSPropertyRule) {
    return rule.cssText;
  }
  if (rule instanceof CSSImportRule) {
    return keepImport(rule, root, usage);
  }
  if (rule instanceof CSSLayerStatementRule) {
    return rule.cssText;
  }
  return keepGroup(rule, root, usage);
};

const keepAll = (rules: CSSRuleList, root: Element, usage: Usage): string => {
  let out = "";
  for (const rule of rules) {
    const text = keep(rule, root, usage);
    if (text) {
      out += `${text}\n`;
    }
  }
  return out;
};

/** The rules from `sheets` (the document's, by default) that `root` uses. */
export const collectCss = (
  root: Element,
  sheets: Iterable<CSSStyleSheet> = document.styleSheets
): CollectedCss => {
  const usage = usageOf(root);
  const stylesheets: string[] = [];
  let css = "";
  for (const sheet of sheets) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      if (sheet.href) {
        stylesheets.push(sheet.href);
      }
      continue;
    }
    stylesheets.push(...importedLinks(rules));
    css += keepAll(rules, root, usage);
  }
  return { css, stylesheets: [...new Set(stylesheets)] };
};
