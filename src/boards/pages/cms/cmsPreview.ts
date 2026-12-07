import { bindPage, type CmsContent } from "../../../../config/cmsBinding.js";
import { hasCmsLinks } from "../../../../config/cmsLinks.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import { useSiteCms } from "./SiteCms";

/**
 * The page as Preview shows it: collection lists filled with published
 * items, and a collection page drawn with its first published item.
 */
export function useCmsPreview(page: PageDesign): PageDesign {
  const content = useSiteCms()?.content;
  if (!((page.cms || hasCmsLinks(page)) && content)) {
    return page;
  }
  return bindPage(page, content, firstItem(page, content));
}

/** A collection page's item to draw: its first published one. */
const firstItem = (page: PageDesign, content: CmsContent) => {
  const pageOf = page.cms?.pageOf;
  return pageOf
    ? ([...content.items]
        .filter((i) => i.collectionId === pageOf && i.status === "published")
        .sort((a, b) => a.sortOrder - b.sortOrder)[0] ?? null)
    : null;
};

/**
 * The page as the canvas draws it while editing: its sections filled from
 * the CMS, as Framer's canvas shows content, and its canvas layers as
 * designed, so they move and size as placed. A list's copies carry their
 * template's id and a suffix (cmsEdit.ts templateId).
 */
export function useCmsCanvas(page: PageDesign): PageDesign {
  const content = useSiteCms()?.content;
  if (!((page.cms || hasCmsLinks(page)) && content && page.sections?.length)) {
    return page;
  }
  const { sections } = bindPage(page, content, firstItem(page, content));
  return sections ? { ...page, sections } : page;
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
