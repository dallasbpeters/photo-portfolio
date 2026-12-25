import {
  CARD_BACK,
  CARD_FRONT,
  LETTERHEAD,
} from "../../boards/studio/layouts/printLayouts";

/**
 * The parts of a card or letterhead the studio can click, drag and color on
 * its preview (StationeryDrag.tsx), and the page behind them.
 */

/** The page itself: what a right-click on no part colors. */
export const PAGE = "Page";

export const PART_LABELS: Record<string, string> = {
  Contact: "Contact lines",
  Letter: "Letter",
  Logo: "Logo",
  Name: "Name",
  Picture1: "Picture 1",
  Picture2: "Picture 2",
  Picture3: "Picture 3",
  [PAGE]: "Background",
  Tagline: "Tagline",
  Title: "Job title",
};

/** The settings section a part's own settings are in (printBlocks.ts). */
export const sectionOfPart = (part: string, side: string): string => {
  if (part !== PAGE) {
    return `print-${part.toLowerCase()}`;
  }
  return side === LETTERHEAD ? "colors" : "print";
};

/**
 * The setting that colors a part on a side, as the layouts read it
 * (printLayouts.ts, printLetter*.ts). None for the logo, which is a picture.
 */
const COLOR_KEYS: Record<string, Record<string, string>> = {
  [CARD_BACK]: {
    Name: "headColor",
    [PAGE]: "cardBackColor",
    Tagline: "printBackInk",
  },
  [CARD_FRONT]: {
    Contact: "printContactColor",
    Name: "cardNameColor",
    [PAGE]: "cardColor",
    Title: "cardTitleColor",
  },
  [LETTERHEAD]: {
    Contact: "printContactColor",
    Letter: "printLetterColor",
    Name: "printNameColor",
    [PAGE]: "bgColor",
  },
};

export const colorKeyOf = (side: string, part: string): string | null =>
  COLOR_KEYS[side]?.[part] ?? null;
