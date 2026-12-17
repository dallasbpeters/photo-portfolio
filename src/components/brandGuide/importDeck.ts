import { MAX_BOARD_ITEMS } from "../../../config/canvas";
import { rememberBrand } from "../../boards/brand/ActiveBrand";
import {
  googleFont,
  SLIDE_WIDTH,
  slideItems,
} from "../../boards/io/pptx/pptxItems";
import type { PptxDeck } from "../../boards/io/pptx/pptxModel";
import { readPptx } from "../../boards/io/pptx/readPptx";
import type { BrandKit } from "../../services/brandKitService";
import { boardsApi, portfolioService } from "../../services/portfolioService";
import type { BoardItem } from "../../types";

/**
 * A slide deck started from a PowerPoint file or template: a board with a
 * frame for each slide (or, when a template has no slides, for each of its
 * layouts), every part a layer to edit on the canvas.
 */

const COLUMNS = 3;
const GAP = 200;
/** Room left on the board, so there is something to add to the deck with. */
const SPARE = 100;
const MAX_ITEMS = MAX_BOARD_ITEMS - SPARE;
/** Pictures sent up at a time. */
const AT_ONCE = 4;
const ENDING = /\.(potx|pptx)$/i;
const KINDS: Record<string, string> = {
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  svg: "image/svg+xml",
  webp: "image/webp",
};

/** Office's own faces, as the free ones drawn to the same widths. */
const STAND_INS: Record<string, string> = {
  arial: "Arimo",
  calibri: "Carlito",
  "calibri light": "Carlito",
  cambria: "Caladea",
  "courier new": "Cousine",
  georgia: "Gelasio",
  helvetica: "Arimo",
  "helvetica neue": "Arimo",
  "times new roman": "Tinos",
};

/** The brand's own face of that name, else the one Google has. */
export const fontFinder =
  (kit: BrandKit) =>
  (name: string | null): string | null => {
    if (!name) {
      return null;
    }
    const key = name.trim().toLowerCase();
    const own = kit.resolvedDoc.typefaces.find(
      (face) => face.ref && face.name.trim().toLowerCase() === key
    );
    return own?.ref ?? googleFont(STAND_INS[key] ?? name.trim());
  };

const uploadAll = async (
  deck: PptxDeck,
  onEach: (done: number, total: number) => void
): Promise<Map<string, string>> => {
  const paths = [
    ...new Set(
      deck.slides.flatMap((slide) =>
        slide.elements.flatMap((el) => (el.kind === "picture" ? [el.path] : []))
      )
    ),
  ];
  const urls = new Map<string, string>();
  const send = async (path: string) => {
    const bytes = deck.files[path];
    const name = path.slice(path.lastIndexOf("/") + 1);
    const type = KINDS[name.slice(name.lastIndexOf(".") + 1).toLowerCase()];
    if (bytes && type) {
      const file = new File([new Uint8Array(bytes)], name, { type });
      const { url } = await portfolioService.uploadImageFile(
        file,
        undefined,
        "boards/uploads"
      );
      urls.set(path, url);
    }
  };
  for (let i = 0; i < paths.length; i += AT_ONCE) {
    onEach(i, paths.length);
    // biome-ignore lint/performance/noAwaitInLoops: a few at a time, so a big template doesn't flood the store
    await Promise.all(paths.slice(i, i + AT_ONCE).map(send));
  }
  return urls;
};

/** As many whole slides as one board can hold. */
export const deckItems = (
  deck: PptxDeck,
  options: Parameters<typeof slideItems>[4]
): { items: BoardItem[]; made: number } => {
  const height = Math.round((SLIDE_WIDTH * deck.height) / deck.width);
  const items: BoardItem[] = [];
  let made = 0;
  for (const slide of deck.slides) {
    const next = slideItems(
      deck,
      slide,
      {
        x: (made % COLUMNS) * (SLIDE_WIDTH + GAP),
        y: Math.floor(made / COLUMNS) * (height + GAP),
      },
      items.length + 1,
      options
    );
    if (items.length + next.length > MAX_ITEMS) {
      break;
    }
    items.push(...next);
    made += 1;
  }
  return { items, made };
};

export interface ImportedDeck {
  boardId: string;
  name: string;
  /** What to tell whoever imported it. */
  said: string;
}

export const importDeck = async (
  kit: BrandKit,
  file: File,
  onProgress: (text: string) => void
): Promise<ImportedDeck> => {
  onProgress("Reading…");
  const deck = readPptx(new Uint8Array(await file.arrayBuffer()));
  const urls = await uploadAll(deck, (done, total) =>
    onProgress(`Picture ${done + 1} of ${total}`)
  );
  const { items, made } = deckItems(deck, {
    fontOf: fontFinder(kit),
    pictureUrl: (path) => urls.get(path) ?? null,
  });
  if (made === 0) {
    throw new Error("The first slide has too many parts for one board.");
  }
  onProgress("Saving…");
  const name = file.name.replace(ENDING, "").trim() || `${kit.name} slides`;
  const board = await boardsApi.create(name);
  await boardsApi.update(board.id, { items });
  rememberBrand(board.id, kit.id);
  const left = deck.slides.length - made;
  return {
    boardId: board.id,
    name,
    said: [
      `${made} ${made === 1 ? "slide" : "slides"} brought in.`,
      left > 0
        ? `${left} left out: the deck has too many parts for one board.`
        : "",
      deck.skipped > 0
        ? `${deck.skipped} parts left out (charts, tables or special shapes).`
        : "",
    ]
      .filter(Boolean)
      .join(" "),
  };
};
