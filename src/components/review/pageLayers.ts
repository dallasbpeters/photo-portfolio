import { createContext } from "react";

/** Where a linked layer goes, as the published page writes it. */
export interface SheetLink {
  external: boolean;
  href: string;
}

/**
 * Layers inside groups that a page links or makes interactive: a nav's
 * links, each with its own click and hover. The page sheet names them;
 * each is drawn in a box that carries its id, as root layers are, so the
 * interactions runtime finds it, and a link wraps it when the page has one.
 */
export interface PageLayers {
  editing: boolean;
  hidden: ReadonlySet<string>;
  ids: ReadonlySet<string>;
  linkOf?: (id: string) => SheetLink | null;
}

export const PageLayersContext = createContext<PageLayers | null>(null);

/**
 * True on the page builder's canvas: every item drawn carries its id
 * (data-element-id), so a click on one inside a section opens its own
 * properties (SectionPopover.tsx). Never on the published page.
 */
export const ElementPickContext = createContext(false);
