import { paletteSwatches, rememberBrand } from "../../boards/brand/ActiveBrand";
import { compositionOnBoard } from "../../boards/studio/composition";
import { brandLayoutsTool } from "../../boards/studio/layouts/brandLayouts";
import { layoutFrame } from "../../boards/studio/layouts/layoutFrame";
import { layoutFontsReady } from "../../boards/studio/layouts/layoutTool";
import {
  CARD_BACK,
  CARD_FRONT,
  LETTERHEAD,
} from "../../boards/studio/layouts/printLayouts";
import { loadPicture } from "../../boards/studio/useBrandPicture";
import { type DeckKind, STATIONERY_SIDES } from "../../config/clientBrand";
import type { BrandKit } from "../../services/brandKitService";
import { brandSharingApi } from "../../services/clientBrandsApi";
import { boardsApi, portfolioService } from "../../services/portfolioService";
import type { BoardItem } from "../../types";
import { openToClients } from "./deckWords";
import { kindOfPage, pageComposition, readPdf } from "./pdfDesign";
import type { Draft } from "./StationeryEditor";
import {
  brandOf,
  contextFor,
  drawValues,
  KIND_LABELS,
  loadSidePictures,
  logoFor,
  releasePictures,
  SIDES,
} from "./stationeryModel";

/**
 * A card or letterhead moved to the canvas: a board with a frame for each
 * side, every part a layer of its own. There the studio has the whole frame
 * editor: move, size and turn anything, and add any text, shape or picture.
 * Its words are opened for clients, who still change nothing else.
 */

const GAP = 200;
const PDF_EXT = /\.pdf$/i;

/** What a client is asked for on each side, by the job of the line. */
const SHARED = { contact: "Contact lines", handle: "Website" };
const LABELS: Record<string, Record<string, string>> = {
  [CARD_BACK]: { ...SHARED, body: "Tagline", headline: "Company name" },
  [CARD_FRONT]: { ...SHARED, headline: "Name", kicker: "Job title" },
  [LETTERHEAD]: { ...SHARED, headline: "Company name", kicker: "Letter" },
};

const upload = async (file: File): Promise<string> =>
  (await portfolioService.uploadImageFile(file, undefined, "boards/studio"))
    .url;

export const makeCanvasDesign = async (
  kit: BrandKit,
  draft: Draft
): Promise<{ boardId: string; frameId: string | null }> => {
  const brand = brandOf(kit);
  const name = draft.name.trim() || `${kit.name} ${KIND_LABELS[draft.kind]}`;
  const swatches = paletteSwatches(kit.resolvedDoc.palette, `${kit.id}-`) ?? [];
  const items: BoardItem[] = [];
  let x = 0;
  let first: string | null = null;
  for (const side of STATIONERY_SIDES[draft.kind]) {
    const values = draft.sides[side] ?? {};
    const drawn = drawValues(kit, side, values);
    const logo = logoFor(kit, brand.copy, side, values);
    // biome-ignore lint/performance/noAwaitInLoops: a side at a time: each waits on its faces and uploads its drawn parts
    const image = logo ? await loadPicture(logo).catch(() => null) : null;
    await layoutFontsReady(drawn, brand.copy);
    const placed = await loadSidePictures(values);
    const ctx = contextFor(side, brand, image, placed);
    const made = await layoutFrame({
      ctx,
      // The card's logo follows the brand's chosen light or dark logo.
      logoKit: { id: kit.id, logos: kit.resolvedDoc.logos },
      pictureUrl: logo,
      swatches,
      title: `${name} · ${SIDES[side]?.label ?? side}`,
      tool: brandLayoutsTool,
      upload,
      values: drawn,
    });
    releasePictures([image, ...placed]);
    const onBoard = compositionOnBoard(
      { ...made, items: openToClients(made.items, LABELS[side]) },
      { x, y: 0 },
      items
    );
    first ??= onBoard[0]?.id ?? null;
    items.push(...onBoard);
    x += ctx.width + GAP;
  }
  const board = await boardsApi.create(name);
  await boardsApi.update(board.id, { items });
  await brandSharingApi.addDeck(kit.id, board.id, name, draft.kind);
  rememberBrand(board.id, kit.id);
  return { boardId: board.id, frameId: first };
};

const loadPdfCanvas = async (boardId?: string) => {
  const board = boardId ? await boardsApi.get(boardId) : null;
  const items = [...(board?.items ?? [])];
  const right = items.reduce(
    (edge, item) => Math.max(edge, item.x + item.width),
    0
  );
  return {
    board,
    items,
    x: items.length ? right + GAP : 0,
  };
};

const savePdfCanvas = async (
  kit: BrandKit,
  name: string,
  kind: DeckKind,
  existing: Awaited<ReturnType<typeof boardsApi.get>> | null,
  items: BoardItem[]
) => {
  const board = existing ?? (await boardsApi.create(name));
  await boardsApi.update(board.id, {
    items,
    ...(existing ? { wires: existing.wires ?? [] } : {}),
  });
  if (!existing) {
    await brandSharingApi.addDeck(kit.id, board.id, name, kind);
  }
  rememberBrand(board.id, kit.id);
  return board;
};

/** Where the studio designs a board's frame: the canvas editor. */
export const canvasLink = (boardId: string, frameId?: string | null): string =>
  `/admin/boards/${encodeURIComponent(boardId)}${
    frameId ? `?frame=${encodeURIComponent(frameId)}` : ""
  }`;

/**
 * A card or letterhead brought in as a PDF: a board with a frame for each
 * page, its words text layers, and the rest SVG layers (pdfDesign.ts). Like
 * a design moved to the canvas, its words are opened for clients.
 */
export const makePdfDesign = async (
  kit: BrandKit,
  file: File,
  options: { boardId?: string; kind?: DeckKind; maxPages?: number } = {}
): Promise<{ boardId: string; frameId: string | null }> => {
  const pages = await readPdf(await file.arrayBuffer(), options.maxPages);
  const [front] = pages;
  if (!front) {
    throw new Error("That PDF has no pages.");
  }
  const kind = options.kind ?? kindOfPage(front);
  const sides =
    kind === "card" || kind === "letterhead" ? STATIONERY_SIDES[kind] : [];
  const kindLabel =
    kind === "card" || kind === "letterhead" ? KIND_LABELS[kind] : kind;
  const name =
    file.name.replace(PDF_EXT, "").trim() || `${kit.name} ${kindLabel}`;
  const {
    board: existing,
    items,
    x: startX,
  } = await loadPdfCanvas(options.boardId);
  let x = startX;
  let first: string | null = null;
  for (const [i, page] of pages.entries()) {
    const side = sides[i];
    const label = side ? (SIDES[side]?.label ?? side) : `Page ${i + 1}`;
    // biome-ignore lint/performance/noAwaitInLoops: a page at a time, each uploading its drawings
    const made = await pageComposition({
      page,
      title: `${name} · ${label}`,
      typefaces: kit.resolvedDoc.typefaces,
      upload,
    });
    const placed = compositionOnBoard(
      {
        ...made,
        items: openToClients(made.items, side ? LABELS[side] : undefined),
      },
      { x, y: 0 },
      items
    );
    first ??= placed[0]?.id ?? null;
    items.push(...placed);
    x += made.width + GAP;
  }
  const board = await savePdfCanvas(kit, name, kind, existing, items);
  return { boardId: board.id, frameId: first };
};
