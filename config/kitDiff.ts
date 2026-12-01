/**
 * What changed between two copies of the kit stylesheet: the one this page
 * runs on and the one the kit gives now (KitSync.tsx). Rules are keyed by
 * selector and compared property by property.
 */

export interface PropertyChange {
  after?: string;
  before?: string;
  property: string;
}

export interface RuleChange {
  changes: PropertyChange[];
  group: string;
  selector: string;
}

const RULE = /([^{}]+)\{([^{}]*)\}/g;
const COMMENT = /\/\*[\s\S]*?\*\//g;
const SPACE = /\s+/g;
const FIRST_CLASS = /\.([a-z][a-z0-9]*)/i;

function rules(css: string): Map<string, Map<string, string>> {
  const out = new Map<string, Map<string, string>>();
  for (const [, rawSelector, body] of css.replace(COMMENT, "").matchAll(RULE)) {
    // Text before the selector, such as an @import, ends at its semicolon.
    const selector = rawSelector
      .slice(rawSelector.lastIndexOf(";") + 1)
      .replace(SPACE, " ")
      .trim();
    const declarations = out.get(selector) ?? new Map<string, string>();
    for (const part of body.split(";")) {
      const colon = part.indexOf(":");
      if (colon > 0) {
        declarations.set(
          part.slice(0, colon).trim(),
          part
            .slice(colon + 1)
            .replace(SPACE, " ")
            .trim()
        );
      }
    }
    out.set(selector, declarations);
  }
  return out;
}

/** The component a rule styles, as people name it: "button" → "Button". */
export function groupOf(selector: string): string {
  if (selector.startsWith("@font-face")) {
    return "Fonts";
  }
  const match = selector.match(FIRST_CLASS);
  if (!match) {
    return "Theme tokens";
  }
  const [, name] = match;
  return name[0].toUpperCase() + name.slice(1);
}

function compare(
  before: Map<string, string>,
  after: Map<string, string>
): PropertyChange[] {
  const changes: PropertyChange[] = [];
  for (const [property, value] of after) {
    if (before.get(property) !== value) {
      changes.push({ after: value, before: before.get(property), property });
    }
  }
  for (const [property, value] of before) {
    if (!after.has(property)) {
      changes.push({ before: value, property });
    }
  }
  return changes;
}

export function kitDiff(before: string, after: string): RuleChange[] {
  const old = rules(before);
  const now = rules(after);
  const selectors = new Set([...old.keys(), ...now.keys()]);
  const out: RuleChange[] = [];
  for (const selector of selectors) {
    const changes = compare(
      old.get(selector) ?? new Map(),
      now.get(selector) ?? new Map()
    );
    if (changes.length) {
      out.push({ changes, group: groupOf(selector), selector });
    }
  }
  return out.sort((a, b) => a.group.localeCompare(b.group));
}

/** A short fingerprint of a stylesheet, to show which copy is which. */
export async function revisionOf(css: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(css)
  );
  return [...new Uint8Array(digest).slice(0, 4)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
