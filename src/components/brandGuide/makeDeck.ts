import { rememberBrand } from "../../boards/brand/ActiveBrand";
import {
  GUIDE_LAYOUTS,
  guideLayoutsTool,
} from "../../boards/studio/layouts/guideLayouts";
import type { BrandKit } from "../../services/brandKitService";
import { boardsApi } from "../../services/portfolioService";
import { openToClients } from "../client/deckWords";
import { PAGE } from "./guidePages";
import { framesFromLayouts, type Job } from "./makeGuidePages";

/**
 * A new slide deck in the brand's look: a board with a frame for each slide
 * (src/boards/present/deckSlides.ts), made from the guide's layouts with words
 * to type over. Edited on the canvas like any board.
 */

/** The slides it starts with, in order. */
const STARTER: { id: string; words?: Job["values"] }[] = [
  { id: "guide-cover", words: { kicker: "Presentation" } },
  { id: "guide-contents", words: { kicker: " " } },
  { id: "guide-divider", words: { headline: "Section title", kicker: " " } },
  {
    id: "guide-split-left",
    words: { body: "Your text here.", headline: "Your point", kicker: " " },
  },
  {
    id: "guide-split-right",
    words: { body: "Your text here.", headline: "Your point", kicker: " " },
  },
  { id: "guide-values", words: { kicker: " " } },
];

const COLUMNS = 3;
const GAP = 200;

export const makeDeck = async (
  kit: BrandKit,
  name: string,
  onProgress?: (done: number, total: number) => void
): Promise<string> => {
  const jobs = STARTER.flatMap(({ id, words }): Job[] => {
    const layout = GUIDE_LAYOUTS.find((one) => one.id === id);
    return layout
      ? [
          {
            h: PAGE.h,
            id,
            label: layout.label,
            tool: guideLayoutsTool,
            values: words,
            w: PAGE.w,
          },
        ]
      : [];
  });
  const { items } = await framesFromLayouts(
    kit,
    jobs,
    (i) => ({
      x: (i % COLUMNS) * (PAGE.w + GAP),
      y: Math.floor(i / COLUMNS) * (PAGE.h + GAP),
    }),
    onProgress
  );
  const board = await boardsApi.create(name);
  // Its words are a client's to fill in; the rest stays as designed.
  await boardsApi.update(board.id, { items: openToClients(items) });
  rememberBrand(board.id, kit.id);
  return board.id;
};
