import { createContext, type ReactNode } from "react";

/**
 * More fields for a component listed in a slot, from the editor around it:
 * in the page builder, its place in the CMS (repeat it for each item, each
 * of its properties from a field), which the slot's list knows nothing of.
 */
export const ElementExtras = createContext<
  ((elementId: string) => ReactNode) | null
>(null);
