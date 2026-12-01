import type { PageRoute } from "./pageRoute.js";

/**
 * How the pages of one site address each other.
 *
 * `files` is a folder of HTML files opened from disk or any static host:
 * `about.html`, with the home page as `index.html`. `hosted` is the site
 * served under a base path, `/s/studio/about`, with the home page at the base.
 */
const TRAILING_SLASHES = /\/+$/;

export type SitePathStyle =
  | { base: string; kind: "hosted" }
  | { kind: "files" };

/** The file or path a page is written to. */
export const pagePath = (route: PageRoute, style: SitePathStyle): string => {
  if (style.kind === "files") {
    // A collection item's page (blog/my-post) stays in the one folder, so
    // every page's relative links keep working.
    return route.home
      ? "index.html"
      : `${route.slug.replaceAll("/", "--")}.html`;
  }
  const base = style.base.replace(TRAILING_SLASHES, "");
  return route.home ? base || "/" : `${base}/${route.slug}`;
};

/** A page link's address, given every route on the site. */
export const pageHrefFor =
  (routes: readonly PageRoute[], style: SitePathStyle) =>
  (slug: string): string => {
    const route = routes.find((r) => r.slug === slug);
    return route ? pagePath(route, style) : "#";
  };

/**
 * The site's routes made consistent: unique slugs, and exactly one home
 * page (the first marked, or the first page when none is).
 */
export const settleRoutes = <T extends { route: PageRoute }>(
  pages: readonly T[]
): T[] => {
  const seen = new Set<string>();
  const homeAt = Math.max(
    0,
    pages.findIndex((p) => p.route.home)
  );
  return pages.map((page, index) => {
    let { slug } = page.route;
    for (let n = 2; seen.has(slug); n += 1) {
      slug = `${page.route.slug}-${n}`;
    }
    seen.add(slug);
    return { ...page, route: { ...page.route, home: index === homeAt, slug } };
  });
};
