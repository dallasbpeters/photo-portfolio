import type { BoardItem } from "../../../../types";
import type { CoverTheme, ThemeLayout } from "./coverTheme";
import { LINE_THEMES } from "./themesOfLines";
import { SHAPE_THEMES } from "./themesOfShape";
import { TYPE_THEMES } from "./themesOfType";
import { type CoverWords, type ThemeAsk, ThemeSheet } from "./themeSheet";

/** Every theme, in the order the page shows them. */
export const COVER_THEMES: readonly CoverTheme[] = [
  ...TYPE_THEMES,
  ...LINE_THEMES,
  ...SHAPE_THEMES,
];

const NO_WORDS: CoverWords = { body: "", headline: "", label: "" };

/** The layers of one cover, back to front, from the top left corner. */
export const buildCover = (
  theme: CoverTheme,
  layout: ThemeLayout,
  ask: ThemeAsk
): BoardItem[] => {
  const written = ask.words.headline.trim() || ask.words.body.trim();
  const sheet = new ThemeSheet(written ? ask : { ...ask, words: NO_WORDS });
  if (written) {
    layout.build(sheet);
  } else if (layout.bare) {
    layout.bare(sheet);
  } else {
    theme.bare(sheet, layout);
  }
  return sheet.items;
};
