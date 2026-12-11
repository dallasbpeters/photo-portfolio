import { createContext, type ReactNode } from "react";

/**
 * More fields for a component listed in a slot, from the editor around it:
 * in the page builder, its place in the CMS (repeat it for each item, each
 * of its properties from a field), which the slot's list knows nothing of.
 */
export const ElementExtras = createContext<
  ((elementId: string) => ReactNode) | null
>(null);

/** Which of a layer's words a field fills, by the field's name. */
export type CmsWordsFrom = Partial<
  Record<"body" | "expand" | "text" | "title", string>
>;

/**
 * The words of a layer the CMS fills (the page builder's connections):
 * shown as where they come from, in place of a box of typed words that no
 * longer shows anywhere.
 */
export const CmsWords = createContext<
  ((elementId: string) => CmsWordsFrom | null) | null
>(null);
