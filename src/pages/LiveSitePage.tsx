import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import type { PaletteEntry } from "../../config/brandKit.js";
import type { PageDesign } from "../../config/pageDesign.js";
import type { PageRoute } from "../../config/pageRoute.js";
import { paletteProperties } from "../../config/paletteBinding.js";
import { liveSiteResponse } from "../sites/liveSiteEarly";

/** The renderer, fetched alongside the page's data rather than after it. */
const renderer = () => import("../sites/renderSitePage");

/**
 * A board's live website page, at /s/<site>/<page>/ (api/_lib/liveSite.ts):
 * drawn exactly as the site export draws it, with Sanity's published words
 * in, then put in place of this app so the page is the whole document.
 */

interface Loaded {
  page: PageDesign & { route: PageRoute };
  palette: PaletteEntry[];
  routes: { home: boolean; slug: string }[];
  site: string;
  textFont?: string | null;
}

/** Where a page of the site lives: the home page at the site's root. */
export const livePath = (site: string, slug: string, home: boolean) =>
  home ? `/s/${site}/` : `/s/${site}/${slug}/`;

export function LiveSitePage() {
  const { site = "", item = "", page: pageSlug = "" } = useParams();
  // An item's own page: <page>/<item> (a collection page and one item).
  const page = item ? `${pageSlug}/${item}` : pageSlug;
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    const load = async () => {
      // The renderer's code and the page's data load at the same time,
      // both started as the app began (liveSiteEarly.ts).
      const [res, { renderSitePage }] = await Promise.all([
        liveSiteResponse(site, page),
        renderer(),
      ]);
      if (!res.ok) {
        throw new Error(
          res.status === 404 ? "Page not found" : "Couldn't load this page"
        );
      }
      const loaded = (await res.json()) as Loaded;
      const html = await renderSitePage(loaded.page, {
        inlinePreview: false,
        pageHref: (slug) => {
          // An item's own page is under its collection page's address.
          if (slug.includes("/")) {
            return `/s/${loaded.site}/${slug}/`;
          }
          const route = loaded.routes.find((r) => r.slug === slug);
          return route ? livePath(loaded.site, route.slug, route.home) : "#";
        },
        paletteStyle: paletteProperties(loaded.palette),
        // The finished page loads its own fonts: waiting for them here only
        // held back its first paint.
        quickPreview: true,
        siteName: loaded.page.route.title || loaded.site,
        textFontRef: loaded.textFont ?? null,
      });
      if (!current) {
        return;
      }
      // The page becomes the document: its own styles, scripts and title.
      document.open();
      document.write(html);
      document.close();
    };
    load().catch((e: unknown) => {
      if (current) {
        setError(e instanceof Error ? e.message : "Couldn't load this page");
      }
    });
    return () => {
      current = false;
    };
  }, [page, site]);

  return <p role="status">{error || "Loading…"}</p>;
}
