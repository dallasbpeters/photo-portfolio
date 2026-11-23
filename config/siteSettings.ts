import type { SiteComponents } from "./siteComponents.js";
import type { SiteConfig } from "./sites.js";
import type { SiteTypography } from "./siteType.js";
import { DEFAULT_THEME, normalizeTheme, type SiteTheme } from "./theme.js";

/** The subset of a site that an admin may edit. */
export interface EditableSiteFields {
  heroTitle: string;
  instagramHandle: string;
  instagramUrl: string;
  name: string;
  ownerName: string;
  shortName: string;
  showShader: boolean;
  tagline: string;
}

/** What GET /api/site-settings returns and the client renders from. */
export type ResolvedSiteSettings = EditableSiteFields & {
  /**
   * The button and input looks of the brand kit the theme names
   * (config/siteComponents.ts). Null with no kit.
   */
  components: SiteComponents | null;
  siteKey: string;
  theme: SiteTheme;
  /**
   * The faces and type scale of the brand kit the theme names, read by the
   * server (the kit itself is private). Null with no kit.
   */
  typography: SiteTypography | null;
};

/** A row from site_settings, with every column possibly NULL. */
export interface SiteSettingsRow {
  hero_title: string | null;
  instagram_handle: string | null;
  instagram_url: string | null;
  name: string | null;
  owner_name: string | null;
  short_name: string | null;
  show_shader: boolean | null;
  site_key: string;
  tagline: string | null;
  theme: unknown;
}

const text = (value: string | null | undefined, fallback: string): string => {
  const trimmed = typeof value === "string" ? value.trim() : "";
  return trimmed === "" ? fallback : trimmed;
};

/**
 * Layers a settings row over the compiled-in defaults.
 *
 * The code defaults always win when a column is NULL or blank, so a missing row,
 * an empty row, or an unreachable database all still render a correct site
 * rather than a blank one.
 */
export const resolveSiteSettings = (
  site: SiteConfig,
  row: SiteSettingsRow | null | undefined,
  typography: SiteTypography | null = null
): ResolvedSiteSettings => {
  const fallbackTheme = DEFAULT_THEME[site.key] ?? DEFAULT_THEME.addison;

  return {
    components: null,
    heroTitle: text(row?.hero_title, site.heroTitle),
    instagramHandle: text(row?.instagram_handle, site.instagramHandle),
    instagramUrl: text(row?.instagram_url, site.instagramUrl),
    name: text(row?.name, site.name),
    ownerName: text(row?.owner_name, site.ownerName),
    shortName: text(row?.short_name, site.shortName),
    showShader: row?.show_shader ?? site.showShader,
    siteKey: site.key,
    tagline: text(row?.tagline, site.tagline),
    theme: normalizeTheme(row?.theme, fallbackTheme),
    typography,
  };
};

/** Defaults with no database involved — the client's first-paint values. */
export const defaultSiteSettings = (site: SiteConfig): ResolvedSiteSettings =>
  resolveSiteSettings(site, null);
