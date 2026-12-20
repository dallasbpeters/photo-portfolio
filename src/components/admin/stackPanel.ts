import { createContext, type ReactNode, useContext } from "react";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { CmsWords } from "./elementExtras";

/**
 * True where a group's stack is set in its own inspector section (the page
 * builder's Stack), so the group's fields leave out their copy of those
 * controls, its list of layers (the Layers panel has them) and flex sizing
 * (Width and Height set Fit, Fill or Fixed there).
 *
 * Not for the page's own settings (PageCanvasInspector): its sections hold
 * slots whose components the Layers panel doesn't list, so a group in a
 * slot lists its own contents there.
 */
export const StackEditedElsewhere = createContext(false);

/**
 * A layer's look (its type, fill, corners, border and shadow) is edited
 * elsewhere: the page builder's Style panel shows it in its own short
 * groups (PageStyleLook), so the layer's own fields leave those out.
 */
export const LookEditedElsewhere = createContext(false);

/**
 * Only what a layer says: its words, pictures, links and what reads the
 * CMS. The page builder's Content mode sets it, so nothing of a layer's
 * look can be changed while its content is.
 */
export const ContentOnly = createContext(false);

/**
 * Design mode: a layer's words that the CMS fills are left to Content mode,
 * so an item's words can't be changed while the look is. Words typed by
 * hand, and links, stay in both modes.
 */
export const WordsEditedElsewhere = createContext(false);

/**
 * The page builder's Style panel for a layer listed inside another (a card
 * in a group, a group in a section): the same layout, spacing, size, fill,
 * border and shadow controls a layer picked on the canvas has, so every
 * group is set the same way wherever it is opened. Null outside the builder.
 */
export const ListedLayerStyle = createContext<
  ((element: ReviewConceptElement) => ReactNode) | null
>(null);

/**
 * What a layer's own fields leave out where they are shown: its look, when
 * a Style panel holds it (never a card's, whose look has parts of its own;
 * a listed layer that follows a kit style keeps what the style allows); its
 * words in Design mode; everything but its content in Content mode.
 */
export const useLayerModes = (
  element: ReviewConceptElement,
  depth: number,
  listed: boolean
) => {
  const contentOnly = useContext(ContentOnly);
  // Design mode leaves out the words the CMS fills: they are the item's,
  // not the design's. Words typed by hand stay, with their link.
  const fromCms = useContext(CmsWords)?.(element.id);
  const wordsElsewhere =
    useContext(WordsEditedElsewhere) &&
    Boolean(fromCms && Object.keys(fromCms).length > 0);
  const lookInStyle = useContext(LookEditedElsewhere);
  const panel = useContext(ListedLayerStyle);
  const listedStyle = panel && listed && !contentOnly ? panel : null;
  const lookElsewhere =
    contentOnly ||
    (element.kind !== "card" &&
      ((lookInStyle && depth === 0) ||
        (Boolean(listedStyle) && lookInStylePanel(element))));
  return { contentOnly, listedStyle, lookElsewhere, wordsElsewhere };
};

/**
 * Whether a layer's look (fill, corners, border, shadow, type) is set in the
 * Style panel. Every group's is, whatever it follows and wherever it is
 * opened: a group always has the same controls. Another layer's is when it
 * follows no kit style and is no card (whose look has parts of its own).
 */
export const lookInStylePanel = (element: ReviewConceptElement): boolean =>
  element.kind === "group" || !(element.styleId || element.kind === "card");
