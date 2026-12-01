import { bindPage } from "../../../../config/cmsBinding.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import { useSiteCms } from "./SiteCms";

/**
 * The page as Preview shows it: collection lists filled with published
 * items, and a collection page drawn with its first published item.
 */
export function useCmsPreview(page: PageDesign): PageDesign {
  const content = useSiteCms()?.content;
  if (!(page.cms && content)) {
    return page;
  }
  const { pageOf } = page.cms;
  const item = pageOf
    ? ([...content.items]
        .filter((i) => i.collectionId === pageOf && i.status === "published")
        .sort((a, b) => a.sortOrder - b.sortOrder)[0] ?? null)
    : null;
  return bindPage(page, content, item);
}

/** Preview of a page with its CMS content in place. */
export function CmsPreviewPage({
  children,
  page,
}: {
  children: (page: PageDesign) => React.ReactNode;
  page: PageDesign;
}) {
  return children(useCmsPreview(page));
}
