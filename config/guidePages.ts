/**
 * A brand kit's guideline pages: frames on a board, made from the Studio's
 * Brand Guidelines layouts and edited there like any frame. The brand guide
 * shows them live, as HTML, in this order.
 */

export interface GuidePage {
  boardId: string;
  frameId: string;
}

const ID = /^[\w-]{1,100}$/;
const MAX_PAGES = 60;

export const pageKey = (page: GuidePage) => `${page.boardId}:${page.frameId}`;

export function cleanGuidePages(value: unknown): GuidePage[] {
  const pages = new Map<string, GuidePage>();
  for (const item of Array.isArray(value) ? value : []) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const { boardId, frameId } = item as Record<string, unknown>;
    if (
      typeof boardId === "string" &&
      ID.test(boardId) &&
      typeof frameId === "string" &&
      ID.test(frameId)
    ) {
      const page = { boardId, frameId };
      pages.set(pageKey(page), page);
    }
  }
  return [...pages.values()].slice(0, MAX_PAGES);
}
