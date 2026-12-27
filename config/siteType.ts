import type { TypeStyle } from "./typeScale.ts";

/**
 * A site's typography, taken from a brand kit.
 *
 * The site names a kit (theme.brandKitId, chosen in Site settings or with
 * "Use on this site" in the Studio's Type & Spacing Scale). Its headline and
 * body faces and its type scale are then what the public pages are set in:
 * the faces replace the theme's display and sans fonts, and each text style
 * becomes a set of CSS variables the pages read —
 *
 *   --type-<name>-size / -weight / -leading / -tracking / -case
 *
 * for the names the scale uses (display, h1…h4, lead, body, small, label).
 * A page falls back to its own size when the scale has no such style, so a
 * site with no kit, or a kit with no scale, looks as it did.
 */

export interface SiteFace {
  family: string;
  /** Where it loads from (config/fontRef.ts); null for a typed name. */
  ref: string | null;
}

export interface SiteTypography {
  body: SiteFace | null;
  headline: SiteFace | null;
  kitId: string;
  kitName: string;
  styles: TypeStyle[];
}

/**
 * The CSS variables a site's typography sets on the page's root: the kit's
 * type scale. Not its faces: the fonts picked in site settings are the
 * site's and the app's (theme/themeFonts.ts). The kit's faces won before,
 * so a font changed in settings showed nowhere.
 */
export const typographyVars = (
  typography: SiteTypography
): Record<string, string> => {
  const vars: Record<string, string> = {};
  for (const s of typography.styles) {
    const key = `--type-${s.name}`;
    // On the text scale too, so Text size in settings scales the kit's.
    vars[`${key}-size`] = `calc(var(--text-root) * ${s.size / 16})`;
    vars[`${key}-weight`] = String(s.weight);
    vars[`${key}-leading`] = String(s.lineHeight);
    vars[`${key}-tracking`] = `${s.tracking}em`;
    vars[`${key}-case`] = s.case;
  }
  return vars;
};
