import type { BoardItem } from "../../../../types";
import type { CoverTheme, ThemeLayout } from "./coverTheme";
import { almanacTheme } from "./sets/almanac";
import { blocksTheme } from "./sets/blocks";
import { crossingTheme } from "./sets/crossing";
import { headlinerTheme } from "./sets/headliner";
import { lineStudyTheme } from "./sets/lineStudy";
import { nestedTheme } from "./sets/nested";
import { oneLineTheme } from "./sets/oneLine";
import { panelTheme } from "./sets/panel";
import { plainTheme } from "./sets/plain";
import { planesTheme } from "./sets/planes";
import { reportTheme } from "./sets/report";
import { slicesTheme } from "./sets/slices";
import { stepsTheme } from "./sets/steps";
import { studiesTheme } from "./sets/studies";
import { windowedTheme } from "./sets/windowed";
import { wovenTheme } from "./sets/woven";
import type { CoverWords, SlotName, ThemeAsk } from "./themeAsk";
import { ThemeSheet } from "./themeSheet";
import { spreadOut } from "./themeSpread";

/** Every theme, in the order the page shows them. */
export const COVER_THEMES: readonly CoverTheme[] = [
  headlinerTheme,
  almanacTheme,
  plainTheme,
  panelTheme,
  crossingTheme,
  reportTheme,
  stepsTheme,
  lineStudyTheme,
  wovenTheme,
  oneLineTheme,
  studiesTheme,
  windowedTheme,
  blocksTheme,
  slicesTheme,
  planesTheme,
  nestedTheme,
];

const NO_WORDS: CoverWords = { body: "", headline: "", label: "" };

/** The layers of one cover, back to front, from the top left corner. */
export const buildCover = (
  theme: CoverTheme,
  layout: ThemeLayout,
  ask: ThemeAsk
): BoardItem[] => {
  const written = ask.words.headline.trim() || ask.words.body.trim();
  // With no words there is nothing an app could cover that is missed.
  const own = { ...ask, drawing: ask.drawing + (theme.first ?? 0) };
  const sheet = new ThemeSheet(
    written
      ? own
      : {
          ...own,
          safe: ask.safe?.round ? ask.safe : undefined,
          words: NO_WORDS,
        }
  );
  if (written) {
    if (!spreadOut(sheet, theme, layout)) {
      layout.build(sheet);
    }
  } else if (layout.bare) {
    layout.bare(sheet);
  } else {
    theme.bare(sheet, layout);
  }
  return sheet.items;
};

/** The part of a theme a layer was made for. */
export const slotOf = (item: BoardItem): SlotName | undefined =>
  (item.config as { coverSlot?: SlotName } | null)?.coverSlot;

/**
 * The layout a theme starts on: the first with a place for everything there
 * is, words and picture, or for as much of it as any has.
 */
export const layoutFor = (theme: CoverTheme, ask: ThemeAsk): ThemeLayout => {
  const held = theme.layouts.map((layout) => {
    const parts = buildCover(theme, layout, ask).flatMap(
      (item) => slotOf(item) ?? []
    );
    return new Set(parts).size;
  });
  return theme.layouts[held.indexOf(Math.max(...held))] as ThemeLayout;
};
