import { createContext, type ReactNode, useContext, useMemo } from "react";
import { pageDesignOf } from "../../../config/pageDesign.js";
import { slugify } from "../../../config/pageRoute.js";
import type { BoardItem } from "../../types";

/**
 * The board's pages: every page frame on the canvas. Link pickers list
 * them, so a link can go to a page on the canvas by picking it, not by
 * typing its slug. A page not yet a website page is listed too, by the
 * address it takes when it becomes one (its name), and marked as a draft.
 */

export interface BoardPage {
  /** Not a website page yet: its address is the one its name will give. */
  draft?: boolean;
  home: boolean;
  slug: string;
  title: string;
}

const BoardPagesContext = createContext<readonly BoardPage[]>([]);

/** The board's pages, one per slug, home first and then by title. */
export const boardPagesOf = (items: readonly BoardItem[]): BoardPage[] => {
  const pages = new Map<string, BoardPage>();
  for (const item of items) {
    if (item.kind !== "frame") {
      continue;
    }
    const page = pageDesignOf(item.config);
    // A site component's frame is a part of pages, not a page.
    if (!page || page.component) {
      continue;
    }
    const { route } = page;
    const title = item.body?.trim() ?? "";
    const slug = route?.slug || slugify(title);
    const known = pages.get(slug);
    // A website page wins its address over a draft of the same name.
    if (slug && (!known || (known.draft && route))) {
      pages.set(slug, {
        ...(route ? {} : { draft: true }),
        home: route?.home ?? false,
        slug,
        title: title || slug,
      });
    }
  }
  return [...pages.values()].sort(
    (a, b) =>
      Number(b.home) - Number(a.home) ||
      Number(a.draft ?? false) - Number(b.draft ?? false) ||
      a.title.localeCompare(b.title)
  );
};

export function BoardPagesProvider({
  children,
  items,
}: {
  children: ReactNode;
  items: readonly BoardItem[];
}) {
  const found = boardPagesOf(items);
  // The same pages keep the same list, so a drag does not redraw pickers.
  const key = JSON.stringify(found);
  // biome-ignore lint/correctness/useExhaustiveDependencies: keyed by content
  const pages = useMemo(() => found, [key]);
  return (
    <BoardPagesContext.Provider value={pages}>
      {children}
    </BoardPagesContext.Provider>
  );
}

export const useBoardPages = (): readonly BoardPage[] =>
  useContext(BoardPagesContext);

/** A page as a choice in a picker. */
export const pageLabel = (page: BoardPage): string => {
  if (page.home) {
    return `${page.title} (home)`;
  }
  return page.draft ? `${page.title} (not on the site yet)` : page.title;
};
