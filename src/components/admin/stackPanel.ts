import { createContext } from "react";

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
 * A layer's words are edited elsewhere: the page builder's Design mode
 * leaves them to Content mode, so what a page says can't be changed while
 * its look is.
 */
export const WordsEditedElsewhere = createContext(false);
