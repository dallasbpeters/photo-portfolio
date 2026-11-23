import type { BrandKitDoc } from "./brandKit.js";
import { componentSource } from "./componentSource.js";
import { styleSample } from "./conceptDefaults.js";
import type { ConceptStyle } from "./conceptStyle.js";

/**
 * A site's components, taken from a brand kit.
 *
 * The site names a kit (theme.brandKitId, chosen in Site settings). The
 * kit's main button, second button and text input are drawn the way
 * the docs draw them (config/componentSource.ts), and the custom properties
 * at the top of each are handed to the public pages renamed —
 *
 *   --site-button-*, --site-button-secondary-*, --site-input-*
 *
 * — for example --site-button-background or --site-input-radius. Each page
 * reads them with its own look as the fallback, so a site with no kit, or a
 * kit without one of these, looks as it did.
 *
 * Links are left out on purpose: a kit's link is coloured for its own
 * ground, and the photo sites set their text on black.
 */

export const SITE_COMPONENT_ROLES = [
  "button",
  "button-secondary",
  "input",
] as const;
export type SiteComponentRole = (typeof SITE_COMPONENT_ROLES)[number];

export interface SiteComponents {
  kitId: string;
  kitName: string;
  /** Which kit style each role came from, by name, for the admin to show. */
  roles: Partial<Record<SiteComponentRole, string>>;
  /** The custom properties to set on the page's root. */
  vars: Record<string, string>;
}

/** A state of a component rather than a component: never a site's default. */
const STATE = /disabled|diasabled|error|invalid|loading/i;
const PRIMARY = /primary|main|solid|filled/i;
const SECONDARY = /secondary|outline|ghost|subtle|tertiary/i;
/** Drawn for a dark ground; the public pages are not all dark. */
const ON_DARK = /dark|inverse|inverted|on-/i;

const usable = (styles: ConceptStyle[], kind: ConceptStyle["kind"]) =>
  styles.filter((s) => s.kind === kind && !STATE.test(s.name));

const first = (
  styles: ConceptStyle[],
  ...tests: ((s: ConceptStyle) => boolean)[]
): ConceptStyle | undefined => {
  for (const test of tests) {
    const found = styles.find(test);
    if (found) {
      return found;
    }
  }
};

/** The kit style each role uses, or none when the kit has no fitting one. */
export const pickRoles = (
  styles: ConceptStyle[]
): Partial<Record<SiteComponentRole, ConceptStyle>> => {
  const buttons = usable(styles, "button");
  const light = (s: ConceptStyle) => !ON_DARK.test(s.name);
  const button = first(
    buttons,
    (s) => PRIMARY.test(s.name) && light(s),
    light,
    () => true
  );
  const rest = buttons.filter((s) => s !== button);
  const secondary = first(
    rest,
    (s) => SECONDARY.test(s.name) && light(s),
    light
  );
  const inputs = usable(styles, "input");
  const picked: Partial<Record<SiteComponentRole, ConceptStyle>> = {};
  if (button) {
    picked.button = button;
  }
  if (secondary) {
    picked["button-secondary"] = secondary;
  }
  const input = first(inputs, light, () => true);
  if (input) {
    picked.input = input;
  }
  return picked;
};

const DECLARATION = /^\s*(--[\w-]+):\s*([^;]+);/gm;

/**
 * The custom properties at the top of a component's CSS, renamed from the
 * component's own prefix to the role's.
 */
export const roleVars = (
  css: string,
  className: string,
  role: SiteComponentRole
): Record<string, string> => {
  const prefix = `--${className}-`;
  const vars: Record<string, string> = {};
  for (const [, name, value] of css.matchAll(DECLARATION)) {
    if (name.startsWith(prefix)) {
      vars[`--site-${role}-${name.slice(prefix.length)}`] = value.trim();
    }
  }
  return vars;
};

/** What a kit gives a site's components; null when it has none to give. */
export const siteComponentsOf = (kit: {
  id: string;
  name: string;
  resolvedDoc: BrandKitDoc;
}): SiteComponents | null => {
  const doc = kit.resolvedDoc;
  const picked = pickRoles(doc.componentStyles);
  const roles: SiteComponents["roles"] = {};
  const vars: Record<string, string> = {};
  for (const role of SITE_COMPONENT_ROLES) {
    const style = picked[role];
    if (!style) {
      continue;
    }
    const { className, css } = componentSource(
      styleSample(style, doc),
      style.name
    );
    Object.assign(vars, roleVars(css, className, role));
    roles[role] = style.name;
  }
  if (Object.keys(vars).length === 0) {
    return null;
  }
  return { kitId: kit.id, kitName: kit.name, roles, vars };
};
