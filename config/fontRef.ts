/**
 * Fonts from outside the app: any Google Fonts family, or a family from an
 * Adobe Fonts web project.
 *
 * The self-hosted families in config/theme.ts stay the site's own type. These
 * are for brands: a kit names its fonts, and text on a board can be set in
 * them. A text style stores a *font ref*, a short string that says where the
 * family comes from, so a published board can load it with no lookup:
 *
 *   g:Playfair Display        a Google Fonts family
 *   a:abc1234:proxima-nova    an Adobe Fonts family (web project id, CSS name)
 *   p:exposure                one of the app's own families (config/theme.ts)
 *   u:abc123/brand-fonts/x.css:Acme Sans
 *                             a family uploaded to a kit: its stylesheet in
 *                             the public blob store (config/fontUpload.ts)
 *
 * Shared by the API (to validate what is stored) and the client (to load and
 * render it).
 */

import { FONT_CHOICES } from "./theme.js";

export type FontSource = "adobe" | "app" | "fontshare" | "google" | "upload";

export interface FontRef {
  /** The CSS font-family name. */
  family: string;
  /** The app's own font id (config/theme.ts); only for app. */
  fontId?: string;
  /** Adobe Fonts web project id; only for adobe. */
  kitId: string | null;
  /** Fontshare family slug; only for fontshare. */
  slug?: string | null;
  source: FontSource;
  /** The uploaded family's stylesheet; only for upload. */
  url?: string;
}

const FAMILY = /^[A-Za-z0-9][A-Za-z0-9 -]{0,63}$/;
const KIT_ID = /^[a-z0-9]{5,16}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;
/** Blob store id, then the stylesheet's path in it. */
const UPLOAD_CSS = /^([a-z0-9]+)\/(brand-fonts\/[A-Za-z0-9._-]+\.css)$/;
const UPLOAD_URL =
  /^https:\/\/([a-z0-9]+)\.public\.blob\.vercel-storage\.com\/(brand-fonts\/[A-Za-z0-9._-]+\.css)$/;

export const isAdobeKitId = (value: unknown): value is string =>
  typeof value === "string" && KIT_ID.test(value);

export const isFontFamilyName = (value: unknown): value is string =>
  typeof value === "string" && FAMILY.test(value);

export const fontRefId = (ref: FontRef): string => {
  if (ref.source === "app") {
    return `p:${ref.fontId ?? ""}`;
  }
  if (ref.source === "google") {
    return `g:${ref.family}`;
  }
  if (ref.source === "fontshare") {
    return `f:${ref.slug}:${ref.family}`;
  }
  if (ref.source === "upload") {
    const [, store, path] = (ref.url ?? "").match(UPLOAD_URL) ?? [];
    return `u:${store}/${path}:${ref.family}`;
  }
  return `a:${ref.kitId}:${ref.family}`;
};

const QUOTED_FAMILY = /^"([^"]+)"/;

/**
 * One of the app's own families as a ref, so a brand kit can name it beside
 * Google, Fontshare and Adobe faces. Its CSS name is the first in its stack
 * ("Exposure[0]"), which is what its @font-face declares.
 */
const appFontRef = (fontId: string): FontRef | null => {
  const font = FONT_CHOICES.find((choice) => choice.id === fontId);
  const family = font?.stack.match(QUOTED_FAMILY)?.[1];
  return font && family
    ? { family, fontId: font.id, kitId: null, source: "app" }
    : null;
};

/** Reads a ref back, or null when the string is not one. */
export const parseFontRef = (value: unknown): FontRef | null => {
  if (typeof value !== "string") {
    return null;
  }
  const after = (...prefixes: string[]): string | null => {
    const prefix = prefixes.find((one) => value.startsWith(one));
    return prefix ? value.slice(prefix.length) : null;
  };
  const google = after("g:", "Google:");
  if (google !== null) {
    const family = google;
    return isFontFamilyName(family)
      ? { family, kitId: null, source: "google" }
      : null;
  }
  const adobe = after("a:", "Adobe:");
  if (adobe !== null) {
    const [kitId, family] = adobe.split(":");
    return isAdobeKitId(kitId) && isFontFamilyName(family)
      ? { family, kitId, source: "adobe" }
      : null;
  }
  const app = after("p:", "App:");
  if (app !== null) {
    return appFontRef(app);
  }
  const fontshare = after("f:", "Fontshare:", "Fonshare:");
  if (fontshare !== null) {
    const [slug, family] = fontshare.split(":");
    const validSlug = typeof slug === "string" && SLUG.test(slug);
    return validSlug && isFontFamilyName(family)
      ? { family, kitId: null, slug, source: "fontshare" }
      : null;
  }
  const upload = after("u:", "Upload:");
  if (upload !== null) {
    const rest = upload;
    const cut = rest.lastIndexOf(":");
    const [, store, path] = rest.slice(0, cut).match(UPLOAD_CSS) ?? [];
    const family = rest.slice(cut + 1);
    return cut > 0 && store && path && isFontFamilyName(family)
      ? {
          family,
          kitId: null,
          source: "upload",
          url: `https://${store}.public.blob.vercel-storage.com/${path}`,
        }
      : null;
  }
  return null;
};

/** Whether a URL is an uploaded family's stylesheet in the blob store. */
export const isUploadedFontCss = (value: unknown): value is string =>
  typeof value === "string" && UPLOAD_URL.test(value);

export const isFontRef = (value: unknown): value is string =>
  parseFontRef(value) !== null;

/** The CSS stack for a ref. */
export const fontRefStack = (ref: FontRef): string =>
  `"${ref.family}", ui-sans-serif, system-ui, sans-serif`;

const ALL_CUTS = [100, 200, 300, 400, 500, 600, 700, 800, 900]
  .flatMap((w) => [`${w}`, `${w}i`])
  .join(",");

/**
 * The stylesheet that serves a Google family in every weight and italic it has.
 *
 * The v1 css endpoint rather than css2 on purpose: css2 refuses a weight the
 * family lacks, so one URL could not serve both a variable family and a
 * single-weight display face. v1 quietly returns the cuts that exist, which
 * is what lets a stored ref be just a family name.
 */
export const googleFontCss = (family: string): string =>
  `https://fonts.googleapis.com/css?family=${encodeURIComponent(family).replace(/%20/g, "+")}:${ALL_CUTS}&display=swap`;

/** The stylesheet for an Adobe Fonts web project. */
export const adobeFontCss = (kitId: string): string =>
  `https://use.typekit.net/${kitId}.css`;

/** The Fontshare stylesheet, served from Fontshare's own CDN. */
export const fontshareFontCss = (slug: string): string =>
  `https://api.fontshare.com/v2/css?f[]=${encodeURIComponent(`${slug}@100,200,300,400,500,600,700,800,900`)}&display=swap`;

export const fontshareFontPreviewCss = (slug: string, weight = 400): string =>
  `https://api.fontshare.com/v2/css?f[]=${encodeURIComponent(`${slug}@${weight}`)}&display=swap`;

/** One family in the Google Fonts catalog, trimmed to what a picker needs. */
export interface CatalogFont {
  /** serif | sans | display | handwriting | mono */
  category: string;
  family: string;
  /** Has an italic. */
  italic: boolean;
  /** Popularity rank, lower is more popular. */
  rank: number;
  /** Google Fonts' curated style tags, such as Playful or Modern. */
  tags?: string[];
  /** True when the family has a variable weight axis. */
  variable: boolean;
  weights: number[];
}

/** A family in Fontshare's catalog. */
export interface FontshareFont extends CatalogFont {
  licenseType: string;
  slug: string;
}

/** A family in an Adobe Fonts web project. */
export interface AdobeFamily {
  /** The CSS name to set it with. */
  family: string;
  /** What Adobe calls it. */
  label: string;
  weights: number[];
}

/**
 * The stylesheet that serves a ref's family, or null for the app's own
 * families (self-hosted, loaded with the app). For an app built on a kit,
 * which has to load the kit's faces itself.
 */
export const fontRefCss = (ref: FontRef): string | null => {
  switch (ref.source) {
    case "google":
      return googleFontCss(ref.family);
    case "fontshare":
      return ref.slug ? fontshareFontCss(ref.slug) : null;
    case "adobe":
      return ref.kitId ? adobeFontCss(ref.kitId) : null;
    case "upload":
      return ref.url ?? null;
    default:
      return null;
  }
};
