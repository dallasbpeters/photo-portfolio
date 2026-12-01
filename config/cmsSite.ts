import { bindPage, type CmsContent } from "./cmsBinding.js";
import type { CmsCollection, CmsItem } from "./cmsModel.js";
import type { PageDesign } from "./pageDesign.js";
import type { PageRoute } from "./pageRoute.js";

type SitePage = PageDesign & { route: PageRoute };

/**
 * The site's pages with the CMS filled in, ready to draw: every page's
 * collection lists repeated over their items, and each collection page
 * drawn once per published item at `<page slug>/<item slug>` in place of
 * the template itself.
 */
export const expandCmsPages = (
  pages: readonly SitePage[],
  content: CmsContent
): SitePage[] => {
  const templateOf = new Map<string, PageRoute>();
  for (const page of pages) {
    const of = page.cms?.pageOf;
    if (of && !templateOf.has(of)) {
      templateOf.set(of, page.route);
    }
  }
  const itemSlug = (collection: CmsCollection, item: CmsItem) => {
    const route = templateOf.get(collection.id);
    return route ? `${route.slug}/${item.slug}` : null;
  };
  return pages.flatMap((page): SitePage[] => {
    const of = page.cms?.pageOf;
    if (!of) {
      return [
        { ...bindPage(page, content, null, { itemSlug }), route: page.route },
      ];
    }
    return content.items
      .filter((item) => item.collectionId === of && item.status === "published")
      .map((item) => ({
        ...bindPage(page, content, item, { itemSlug }),
        route: {
          ...page.route,
          description: page.route.description,
          home: false,
          slug: `${page.route.slug}/${item.slug}`,
          title: item.title,
        },
      }));
  });
};
