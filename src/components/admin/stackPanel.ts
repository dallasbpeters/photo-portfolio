import { createContext } from "react";

/**
 * True where a group's stack is set in its own inspector section (the page
 * builder's Stack), so the group's fields leave out their copy of those
 * controls, its list of layers (the Layers panel has them) and flex sizing
 * (Width and Height set Fit, Fill or Fixed there).
 */
export const StackEditedElsewhere = createContext(false);
