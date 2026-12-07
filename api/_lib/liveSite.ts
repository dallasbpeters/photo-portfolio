import type { VercelRequest, VercelResponse } from "@vercel/node";
import { bindPage } from "../../config/cmsBinding.js";
import { hasCmsLinks } from "../../config/cmsLinks.js";
import { kitTextFontRef } from "../../config/conceptDefaults.js";
import { styledPage } from "../../config/kitStyledPage.js";
import { type PageDesign, pageDesignOf } from "../../config/pageDesign.js";
import { sitePageId } from "../../config/sanityPage.js";
import { applySitePage } from "../../config/sanityPageApply.js";
import { loadKit } from "./brandKitStore.js";
import type { getSql } from "./db.js";
import { slugify } from "./pages.js";
import { sanityQuery, writeConfig } from "./sanityPages.js";
import { loadBoardCms } from "./siteCms.js";

/**
 * A board's website, live: each page switched on in the builder (route.live)
 * is public at /s/<site>/<page>/, the home page at /s/<site>/. The site is
 * the board's slug. Nothing else on the board is public, and a page that is
 * not switched on is not found.
 */

type Sql = ReturnType<typeof getSql>;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The board's site address: its slug, given one from its title if it has none. */
export const siteAddressOf = async (sql: Sql, boardId: string) => {
  const rows = (await sql`
    SELECT slug, title FROM boards WHERE id::text = ${boardId} LIMIT 1
  `) as { slug: string | null; title: string }[];
  const [board] = rows;
  if (!board) {
    return null;
  }
  if (board.slug) {
    return board.slug;
  }
  const base = slugify(board.title) || "site";
  const taken = (await sql`
    SELECT slug FROM boards WHERE slug = ${base} OR slug LIKE ${`${base}-%`}
  `) as { slug: string | null }[];
  const used = new Set(taken.map((row) => row.slug));
  let slug = base;
  for (let n = 2; used.has(slug); n += 1) {
    slug = `${base}-${n}`;
  }
  // Only when still unset: two first requests at once agree on one slug.
  const set = (await sql`
    UPDATE boards SET slug = ${slug}
    WHERE id::text = ${boardId} AND slug IS NULL
    RETURNING slug
  `) as { slug: string }[];
  const [mine] = set;
  if (mine) {
    return mine.slug;
  }
  const again = (await sql`
    SELECT slug FROM boards WHERE id::text = ${boardId} LIMIT 1
  `) as { slug: string | null }[];
  const [now] = again;
  return now?.slug ?? null;
};

/** POST ?part=site: the board's site address, for the builder's Live switch. */
export const handleSiteAddress = async (
  sql: Sql,
  boardId: string,
  req: VercelRequest,
  res: VercelResponse
) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const site = await siteAddressOf(sql, boardId);
  return site
    ? res.status(200).json({ site })
    : res.status(404).json({ error: "Board not found" });
};

export interface LivePage {
  boardId: string;
  frameId: string;
  /** An item's own page, when the address names one: <page>/<item>. */
  itemSlug?: string;
  page: PageDesign;
  /** Every live page of the site, so links between them resolve. */
  routes: { home: boolean; slug: string }[];
  /** Each collection's item page, by collection id: the live page that is
   * its template (PageCms.pageOf). */
  templates: Record<string, string>;
}

/** The live page a public address names, or null. */
export const findLivePage = async (
  sql: Sql,
  site: string,
  slug: string
): Promise<LivePage | null> => {
  // <page>/<item>: a collection page drawn with one of its items.
  const [pageSlug = "", itemSlug, extra] = slug.split("/");
  if (
    extra !== undefined ||
    !(SLUG.test(site) && (pageSlug === "" || SLUG.test(pageSlug))) ||
    (itemSlug !== undefined && !SLUG.test(itemSlug))
  ) {
    return null;
  }
  const rows = (await sql`
    SELECT i.id, i.board_id, i.config
    FROM board_items i JOIN boards b ON b.id = i.board_id
    WHERE b.slug = ${site} AND i.kind = 'frame'
  `) as {
    board_id: string;
    config: Record<string, unknown> | null;
    id: string;
  }[];
  const live = rows.flatMap((row) => {
    const page = pageDesignOf(row.config);
    return page?.route?.live ? [{ page, route: page.route, row }] : [];
  });
  const found = live.find(({ route }) =>
    pageSlug === "" ? route.home : route.slug === pageSlug
  );
  if (!found || (itemSlug && !found.page.cms?.pageOf)) {
    return null;
  }
  const templates: Record<string, string> = {};
  for (const { page, route } of live) {
    const of = page.cms?.pageOf;
    if (of && !templates[of]) {
      templates[of] = route.slug;
    }
  }
  return {
    boardId: found.row.board_id,
    frameId: found.row.id,
    ...(itemSlug ? { itemSlug } : {}),
    page: found.page,
    routes: live.map(({ route }) => ({
      home: route.home,
      slug: route.slug,
    })),
    templates,
  };
};

/** The page with Sanity's published words in, when the site uses Sanity. */
const withSanity = async (found: LivePage): Promise<PageDesign> => {
  const config = writeConfig();
  // Only a page switched on for Sanity (PageRoute.sanity) reads it.
  if (!(config && found.page.route?.sanity === true)) {
    return found.page;
  }
  try {
    const doc = await sanityQuery(
      config,
      "*[_id == $id][0]",
      { id: sitePageId(found.boardId, found.frameId) },
      "published",
      fetch
    );
    return doc && typeof doc === "object"
      ? applySitePage(found.page, doc as Parameters<typeof applySitePage>[1], {
          dataset: config.dataset,
          projectId: config.projectId,
        })
      : found.page;
  } catch (error) {
    // The board's own words still draw when Sanity can't be reached.
    console.error("[site] Sanity read failed", error);
    return found.page;
  }
};

/**
 * The page with its CMS content in: collection lists repeated over their
 * published items, layers filled from their fields, and a collection page
 * drawn with its first published item, as the builder's Preview draws it.
 */
const withCms = async (
  sql: Sql,
  found: LivePage,
  site: string,
  page: PageDesign
): Promise<PageDesign | null> => {
  // Bindings, or links to CMS items (cmsLinks.ts), need the content.
  if (!(page.cms || hasCmsLinks(page))) {
    return page;
  }
  try {
    const content = await loadBoardCms(sql, found.boardId);
    const pageOf = page.cms?.pageOf;
    const published = [...content.items]
      .filter((i) => i.collectionId === pageOf && i.status === "published")
      .sort((a, b) => a.sortOrder - b.sortOrder);
    // The item the address names, or the first one on the page itself.
    const item = found.itemSlug
      ? published.find((i) => i.slug === found.itemSlug)
      : (published[0] ?? null);
    if (item === undefined) {
      return null;
    }
    const bound = bindPage(page, content, item, {
      itemSlug: (collection, entry) => {
        const template = found.templates[collection.id];
        return template ? `${template}/${entry.slug}` : null;
      },
      pageHref: (slug) => `/s/${site}/${slug}/`,
    });
    return found.itemSlug && item && bound.route
      ? {
          ...bound,
          route: {
            ...bound.route,
            home: false,
            slug: `${bound.route.slug}/${item.slug}`,
            title: item.title,
          },
        }
      : bound;
  } catch (error) {
    // The page still draws, as designed, when the CMS can't be read.
    console.error("[site] CMS read failed", error);
    return page;
  }
};

/** GET /api/site?site=&page=: a live page, ready to draw. Public. */
export const handleLiveSite = async (
  sql: Sql,
  req: VercelRequest,
  res: VercelResponse
) => {
  const site = String(req.query.site ?? "");
  const slug = String(req.query.page ?? "");
  const found = await findLivePage(sql, site, slug);
  if (!found) {
    return res.status(404).json({ error: "Page not found" });
  }
  const page = await withCms(sql, found, site, await withSanity(found));
  if (!page) {
    return res.status(404).json({ error: "Page not found" });
  }
  const kit = page.kitId ? await loadKit(sql, page.kitId) : null;
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60");
  return res.status(200).json({
    // Drawn with the kit's component styles as they are now, as the builder
    // and its preview draw it (config/kitStyledPage.ts).
    page: styledPage(page, kit?.resolvedDoc.componentStyles ?? []),
    palette: kit?.resolvedDoc.palette ?? [],
    routes: found.routes,
    site,
    // Section words with no font of their own read in it (renderSitePage).
    textFont: kitTextFontRef(kit?.resolvedDoc),
  });
};
