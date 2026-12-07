import type { CSSProperties } from "react";
import type { CmsContent } from "../../config/cmsBinding.js";
import { expandCmsPages } from "../../config/cmsSite.js";
import type { ConceptStyle } from "../../config/conceptStyle.js";
import { styledPage } from "../../config/kitStyledPage.js";
import { type PageDesign, pageDesignOf } from "../../config/pageDesign.js";
import type { PageRoute } from "../../config/pageRoute.js";
import {
  pageHrefFor,
  pagePath,
  type SitePathStyle,
  settleRoutes,
} from "../../config/sitePaths.js";
import { type ZipFile, zip } from "../lib/zip";
import type { BoardItem } from "../types";
import { renderSitePage } from "./renderSitePage";

export type SitePage = PageDesign & { route: PageRoute };

/**
 * The board's website: every page frame marked as a site page, in the
 * order they sit on the board (top to bottom, then left to right), with
 * slugs made unique and one home page.
 */
export const sitePagesOf = (items: readonly BoardItem[]): SitePage[] => {
  const pages = [...items]
    .filter((item) => item.kind === "frame")
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((item) => pageDesignOf(item.config))
    .filter((page): page is SitePage => Boolean(page?.route));
  return settleRoutes(pages);
};

export interface RenderedPage {
  html: string;
  path: string;
}

/** Every page of the site, drawn to HTML, addressed in one path style. */
export async function renderSite(
  sitePages: readonly SitePage[],
  options: {
    /** The site's CMS, filled into its lists and collection pages. */
    content?: CmsContent;
    paletteOf: (kitId: string | null) => CSSProperties | undefined;
    siteName: string;
    style: SitePathStyle;
    /** The kit's component styles now, so linked components follow them. */
    stylesOf?: (kitId: string | null) => ConceptStyle[];
    /** The kit's body typeface, for section words (renderSitePage). */
    textFontOf?: (kitId: string | null) => string | null;
  }
): Promise<RenderedPage[]> {
  const pages = expandCmsPages(
    sitePages,
    options.content ?? { collections: [], items: [] }
  );
  const routes = pages.map((page) => page.route);
  const pageHref = pageHrefFor(routes, options.style);
  const out: RenderedPage[] = [];
  for (const page of pages) {
    // One page at a time: each is drawn into the live document to read its
    // styles, and two drawn at once would match each other's rules.
    // biome-ignore lint/performance/noAwaitInLoops: deliberately sequential, see above
    const html = await renderSitePage(
      {
        ...styledPage(page, options.stylesOf?.(page.kitId) ?? []),
        route: page.route,
      },
      {
        pageHref,
        paletteStyle: options.paletteOf(page.kitId),
        siteName: options.siteName,
        textFontRef: options.textFontOf?.(page.kitId) ?? null,
      }
    );
    out.push({ html, path: pagePath(page.route, options.style) });
  }
  return out;
}

/** The site as a zip of HTML files, ready to open or upload anywhere. */
export const siteZip = (pages: readonly RenderedPage[]): Blob => {
  const encoder = new TextEncoder();
  const files: ZipFile[] = pages.map((page) => ({
    bytes: encoder.encode(page.html) as Uint8Array<ArrayBuffer>,
    name: page.path,
  }));
  return zip(files);
};
