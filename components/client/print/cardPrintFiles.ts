import { safeName } from "../../../boards/brand/kitSync/plan";
import type { ClientDeck } from "../../../config/clientBrand";
import type { PrintFile } from "../../../config/printers";
import { clientBrandsApi } from "../../../services/clientBrandsApi";
import type { BoardItem } from "../../../types";
import { refreshPrintFile } from "./refreshPrintFiles";

/**
 * Every business card side on the canvas gets its own print file, made here
 * in the client area. Before, only the Mac kit sync made them: a card side
 * it had not sent (or one deleted online) had no file, so its set printed
 * one side and its mockup showed the wrong back. Now pairing a back,
 * editing a card or opening Print makes what is missing, and the mockups
 * are drawn again from the new files.
 */

export interface CardSource {
  boardId: string;
  deckId: string;
  frameId: string;
  name: string;
  /** "<boardId>:<frameId>", the print file's source. */
  source: string;
}

/** The card designs that are one frame of a board: each one prints. */
export const cardSourcesOf = (
  decks: readonly Pick<
    ClientDeck,
    "boardId" | "frameId" | "id" | "kind" | "name"
  >[]
): CardSource[] =>
  decks.flatMap((deck) =>
    deck.kind === "card" && deck.boardId && deck.frameId
      ? [
          {
            boardId: deck.boardId,
            deckId: deck.id,
            frameId: deck.frameId,
            name: deck.name,
            source: `${deck.boardId}:${deck.frameId}`,
          },
        ]
      : []
  );

/** Card sides with no print file at all. */
export const missingCardSources = (
  sources: readonly CardSource[],
  files: readonly Pick<PrintFile, "source">[]
): CardSource[] => {
  const have = new Set(files.map((file) => file.source));
  return sources.filter((one) => !have.has(one.source));
};

/** A new file's name, as the kit sync names it: "<design>-<frame>-<id>". */
export const cardFileName = (one: CardSource, frame: BoardItem): string =>
  `${safeName(one.name)}-${safeName(frame.body || frame.id).slice(0, 48)}-${one.frameId.slice(0, 8)}.pdf`;

/**
 * The print files of `sources` made where missing or out of date. One at a
 * time: the print server takes one job at once. Returns how many were made.
 */
export const makeCardFiles = async (
  kitId: string,
  sources: readonly CardSource[],
  files: readonly PrintFile[]
): Promise<number> => {
  const bySource = new Map(files.map((file) => [file.source, file]));
  // Read through the design, as the client area reads it: the studio's
  // board route turns a client away ("Board not found").
  const itemsOf = (deckId: string) =>
    clientBrandsApi.deck(deckId).then((board) => board.items ?? []);
  let made = 0;
  let failed: unknown = null;
  for (const one of sources) {
    // biome-ignore lint/performance/noAwaitInLoops: one print at a time; the print server takes one job at once.
    const items = await itemsOf(one.deckId);
    const frame = items.find(
      (item) => item.id === one.frameId && item.kind === "frame"
    );
    if (!frame) {
      continue;
    }
    const file = bySource.get(one.source) ?? {
      name: cardFileName(one, frame),
      source: one.source,
    };
    // One side that fails (the print server busy) is tried once more, and
    // never stops the other sides.
    const once = () => refreshPrintFile(kitId, file, frame, items);
    try {
      const { blob } = await once().catch(once);
      made += blob ? 1 : 0;
    } catch (e) {
      failed = e;
    }
  }
  if (failed && made === 0) {
    throw failed;
  }
  return made;
};

/** A card and the back it is paired with, as print sources. */
export const pairSources = (
  decks: readonly ClientDeck[],
  frontId: string,
  backId: string | null
): CardSource[] =>
  cardSourcesOf(
    decks.filter((deck) => deck.id === frontId || deck.id === backId)
  );
