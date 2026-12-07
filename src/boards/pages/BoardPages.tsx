import { createContext, type ReactNode, useContext, useMemo } from "react";
import { pageDesignOf } from "../../../config/pageDesign.js";
import type { BoardItem } from "../../types";

/**
 * The site's pages: every frame on the board that is a page with an
 * address. Link pickers list them, so a link can go to a page on the canvas
 * by picking it, not by typing its slug.
 */

export interface BoardPage {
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
    const route = pageDesignOf(item.config)?.route;
    if (route?.slug && !pages.has(route.slug)) {
      pages.set(route.slug, {
        home: route.home,
        slug: route.slug,
        title: item.body?.trim() || route.slug,
      });
    }
  }
  return [...pages.values()].sort(
    (a, b) => Number(b.home) - Number(a.home) || a.title.localeCompare(b.title)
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
export const pageLabel = (page: BoardPage): string =>
  page.home ? `${page.title} (home)` : page.title;
