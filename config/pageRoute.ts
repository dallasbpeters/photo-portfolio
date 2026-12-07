import { bounded, str } from "./conceptValues.js";
import {
  type BreakpointStyle,
  cleanBreakpointStyles,
} from "./pageBreakpointStyle.js";
import { cleanFrameGrid, type FrameGrid } from "./pageFrameGrid.js";

/**
 * A page frame as one page of a website.
 *
 * A board is a site: every page frame on it that carries a `route` is a page,
 * served at its slug, and the one marked `home` is served at the site's root.
 * Nothing here needs a new column — it rides in the frame's `pageDesign`
 * JSON beside the design itself, through the same cleaner.
 *
 * The frame is designed at its own width (desktop). Tablet and phone keep
 * only what differs from it: a box moved or resized, an element hidden, a
 * different page height. A box with no override is scaled across from the
 * desktop layout, so a page with no overrides still fits a phone.
 *
 * Shared by the browser and the server, so it uses no browser or Node globals.
 */

export const NARROW_BREAKPOINTS = ["tablet", "phone"] as const;
export type NarrowBreakpoint = (typeof NARROW_BREAKPOINTS)[number];
export type Breakpoint = "desktop" | NarrowBreakpoint;

/** The width each narrow layout is designed at, in CSS pixels. */
export const BREAKPOINT_WIDTH: Record<NarrowBreakpoint, number> = {
  phone: 390,
  tablet: 768,
};

/** The viewport width at which a visitor switches to that layout. */
export const BREAKPOINT_BELOW: Record<NarrowBreakpoint, number> = {
  phone: 600,
  tablet: 1024,
};

export interface RouteBox {
  height: number;
  width: number;
  x: number;
  y: number;
}

export interface PageRoute {
  /** Search and share-card description. */
  description: string;
  /** Served at the site's root instead of at its slug. */
  home: boolean;
  /**
   * Public at /s/<site>/<slug>/ (or /s/<site>/ for the home page). Off
   * until switched on; the rest of the board stays private.
   */
  live?: boolean;
  /**
   * Kept in step with a Sanity document (useSanityPageSync.ts), and drawn
   * with its words on the live site. Off until switched on: a page of a site
   * that is not run from Sanity never reads or writes it.
   */
  sanity?: boolean;
  /** The site's address, the board's slug, kept here once a page goes live. */
  site?: string;
  /** Lowercase letters, digits and hyphens. */
  slug: string;
  /** The browser tab and share-card title. */
  title: string;
}

export type PageLink =
  | { kind: "page"; slug: string }
  | { kind: "url"; url: string }
  | { email: string; kind: "email" }
  /** One CMS item's own page, found as the page is drawn (cmsLinks.ts). */
  | { itemId: string; kind: "item" };

export interface BreakpointOverride {
  /** Boxes placed for this width, by element id. */
  boxes: Record<string, RouteBox>;
  /** This width's own layout grid; without one it uses desktop's. */
  grid?: FrameGrid;
  /** The page's height at this width; null keeps the desktop height. */
  height: number | null;
  /** Element ids left out at this width. */
  hidden: string[];
  /** Sizes and stack layout set at this width, by layer id at any depth. */
  styles?: Record<string, BreakpointStyle>;
}

export type PageBreakpoints = Partial<
  Record<NarrowBreakpoint, BreakpointOverride>
>;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const NOT_SLUG = /[^a-z0-9]+/g;
const EDGE_HYPHENS = /^-+|-+$/g;
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
const MAX_SLUG = 64;
const MAX_TITLE = 120;
const MAX_DESCRIPTION = 300;
const MAX_URL = 2000;
const MAX_HEIGHT = 12_000;
/** How far past the page a layer may sit, any side. */
export const OFF_PAGE = 12_000;

/** "About the Studio!" → "about-the-studio". Empty when nothing is left. */
export const slugify = (value: string): string =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(NOT_SLUG, "-")
    .replace(EDGE_HYPHENS, "")
    .slice(0, MAX_SLUG)
    .replace(EDGE_HYPHENS, "");

export const isSlug = (value: unknown): value is string =>
  typeof value === "string" && value.length <= MAX_SLUG && SLUG.test(value);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

export const cleanRoute = (value: unknown): PageRoute | null => {
  if (!isRecord(value)) {
    return null;
  }
  const slug = isSlug(value.slug) ? value.slug : slugify(str(value.slug, 200));
  if (!slug) {
    return null;
  }
  return {
    description: str(value.description, MAX_DESCRIPTION),
    home: value.home === true,
    ...(value.live === true ? { live: true } : {}),
    ...(value.sanity === true ? { sanity: true } : {}),
    ...(isSlug(value.site) ? { site: value.site } : {}),
    slug,
    title: str(value.title, MAX_TITLE),
  };
};

/** Only web and mail addresses: a stored link never becomes a script. */
const safeUrl = (value: unknown): string | null => {
  if (typeof value !== "string" || value.length > MAX_URL) {
    return null;
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : null;
  } catch {
    return null;
  }
};

/** A CMS item's id, as a link keeps it (cmsLinks.ts CMS_HREF). */
const ITEM_ID = /^[\w:.-]{1,80}$/;

export const cleanLink = (value: unknown): PageLink | null => {
  if (!isRecord(value)) {
    return null;
  }
  if (value.kind === "page" && isSlug(value.slug)) {
    return { kind: "page", slug: value.slug };
  }
  if (value.kind === "url") {
    const url = safeUrl(value.url);
    return url ? { kind: "url", url } : null;
  }
  if (
    value.kind === "item" &&
    typeof value.itemId === "string" &&
    ITEM_ID.test(value.itemId)
  ) {
    return { itemId: value.itemId, kind: "item" };
  }
  if (
    value.kind === "email" &&
    typeof value.email === "string" &&
    value.email.length <= 254 &&
    EMAIL.test(value.email)
  ) {
    return { email: value.email, kind: "email" };
  }
  return null;
};

/** Links by element id, keeping only elements the page has. */
export const cleanLinks = (
  value: unknown,
  ids: ReadonlySet<string>
): Record<string, PageLink> => {
  const links: Record<string, PageLink> = {};
  if (!isRecord(value)) {
    return links;
  }
  for (const [id, raw] of Object.entries(value)) {
    const link = ids.has(id) ? cleanLink(raw) : null;
    if (link) {
      links[id] = link;
    }
  }
  return links;
};

const cleanBox = (value: unknown, width: number): RouteBox | null => {
  if (!isRecord(value)) {
    return null;
  }
  // Off any edge of the page too, as on desktop (cleanPage).
  const x = Math.round(bounded(value.x, -OFF_PAGE, OFF_PAGE, 0));
  const y = Math.round(bounded(value.y, -OFF_PAGE, MAX_HEIGHT - 1, 0));
  return {
    height: Math.round(
      bounded(value.height, 1, MAX_HEIGHT - Math.max(0, y), 120)
    ),
    width: Math.round(
      bounded(value.width, 1, OFF_PAGE, width - Math.max(0, x))
    ),
    x,
    y,
  };
};

const cleanOverride = (
  value: unknown,
  width: number,
  ids: ReadonlySet<string>,
  layerIds: ReadonlySet<string>
): BreakpointOverride | null => {
  if (!isRecord(value)) {
    return null;
  }
  const boxes: Record<string, RouteBox> = {};
  if (isRecord(value.boxes)) {
    for (const [id, raw] of Object.entries(value.boxes)) {
      const box = ids.has(id) ? cleanBox(raw, width) : null;
      if (box) {
        boxes[id] = box;
      }
    }
  }
  const hidden = Array.isArray(value.hidden)
    ? [
        ...new Set(
          value.hidden.filter(
            (id): id is string => typeof id === "string" && ids.has(id)
          )
        ),
      ]
    : [];
  const height =
    typeof value.height === "number" && Number.isFinite(value.height)
      ? Math.round(bounded(value.height, 200, MAX_HEIGHT, 900))
      : null;
  const styles = cleanBreakpointStyles(value.styles, layerIds);
  const grid = isRecord(value.grid)
    ? cleanFrameGrid(value.grid as Partial<FrameGrid>, new Set(ids))
    : undefined;
  return {
    boxes,
    ...(grid ? { grid } : {}),
    height,
    hidden,
    ...(Object.keys(styles).length > 0 ? { styles } : {}),
  };
};

export const cleanBreakpoints = (
  value: unknown,
  ids: ReadonlySet<string>,
  layerIds: ReadonlySet<string>
): PageBreakpoints => {
  const out: PageBreakpoints = {};
  if (!isRecord(value)) {
    return out;
  }
  for (const name of NARROW_BREAKPOINTS) {
    const override = cleanOverride(
      value[name],
      BREAKPOINT_WIDTH[name],
      ids,
      layerIds
    );
    if (override) {
      out[name] = override;
    }
  }
  return out;
};

/**
 * Where a box sits at a narrow width when nobody has placed it there: the
 * desktop box scaled across, never wider than the page.
 */
export const scaledBox = (
  box: RouteBox,
  fromWidth: number,
  toWidth: number
): RouteBox => {
  const ratio = toWidth / fromWidth;
  const x = Math.round(box.x * ratio);
  const width = Math.max(1, Math.round(box.width * ratio));
  // A layer on the page stays on it; one hanging off an edge keeps hanging.
  const onPage = box.x >= 0 && box.x + box.width <= fromWidth;
  return {
    height: box.height,
    width: onPage ? Math.max(1, Math.min(toWidth - x, width)) : width,
    x,
    y: box.y,
  };
};

/** The address a link goes to, with page links resolved against the site. */
export const hrefOf = (
  link: PageLink,
  pageHref: (slug: string) => string
): string => {
  switch (link.kind) {
    case "page":
      return pageHref(link.slug);
    case "url":
      return link.url;
    case "email":
      return `mailto:${link.email}`;
    default:
      return "#";
  }
};

/** Whether a link leaves the site, so it opens in a new tab. */
export const isExternal = (link: PageLink): boolean => link.kind === "url";
