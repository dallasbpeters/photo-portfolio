import { paletteSwatches } from "../../boards/brand/ActiveBrand";
import { compositionOnBoard } from "../../boards/studio/composition";
import { brandCopyOf } from "../../boards/studio/layouts/brandCopy";
import { brandLayoutsTool } from "../../boards/studio/layouts/brandLayouts";
import {
  GUIDE_LAYOUTS,
  guideLayoutsTool,
} from "../../boards/studio/layouts/guideLayouts";
import { layoutFrame } from "../../boards/studio/layouts/layoutFrame";
import { layoutFontsReady } from "../../boards/studio/layouts/layoutTool";
import {
  CARD_BACK,
  CARD_FRONT,
  LETTERHEAD,
} from "../../boards/studio/layouts/printLayouts";
import type { ImageTool, StudioValues } from "../../boards/studio/types";
import type { GuidePage } from "../../config/guidePages";
import { type BrandKit, brandKitsApi } from "../../services/brandKitService";
import { boardsApi, portfolioService } from "../../services/portfolioService";
import type { BoardItem } from "../../types";
import { PAGE, themeFor } from "./guidePages";

/**
 * The brand's guideline pages made as frames on a board of their own: each
 * Brand Guidelines layout, then the print files (the business card front and
 * back, the letterhead) at their paper sizes, every part a layer to edit.
 * The kit keeps which frames they are (guidelinePages), and the brand guide
 * shows them live from the board.
 */

const HEX6 = /^#[\da-f]{6}$/i;
const COLUMNS = 3;
const GAP = 200;

/** The print files, at 300 dpi. */
export const PRINT_PIECES = [
  { h: 600, id: CARD_FRONT, label: "Business card, front", w: 1050 },
  { h: 600, id: CARD_BACK, label: "Business card, back", w: 1050 },
  { h: 3300, id: LETTERHEAD, label: "Letterhead, Letter", w: 2550 },
] as const;

const upload = async (file: File): Promise<string> =>
  (await portfolioService.uploadImageFile(file, undefined, "boards/studio"))
    .url;

const defaultsOf = (tool: ImageTool): StudioValues =>
  Object.fromEntries(
    tool.params.map((p) => [p.key, "default" in p ? p.default : null])
  );

/** One frame to make: a layout, at a size. */
export interface Job {
  h: number;
  id: string;
  label: string;
  tool: ImageTool;
  values?: StudioValues;
  w: number;
}

const jobsFor = (): Job[] => [
  ...GUIDE_LAYOUTS.map((l) => ({
    h: PAGE.h,
    id: l.id,
    label: l.label,
    tool: guideLayoutsTool,
    w: PAGE.w,
  })),
  ...PRINT_PIECES.map((p) => ({
    ...p,
    tool: brandLayoutsTool,
    values: {},
  })),
];

/** Where each frame goes: the pages in rows of three, print files below. */
const spot = (i: number, job: Job, printTop: number) => {
  if (job.tool === guideLayoutsTool) {
    return {
      x: (i % COLUMNS) * (PAGE.w + GAP),
      y: Math.floor(i / COLUMNS) * (PAGE.h + GAP),
    };
  }
  const n = i - GUIDE_LAYOUTS.length;
  return { x: n * (1050 + GAP), y: printTop };
};

/** Layouts as frames in the brand's look, every part a layer to edit. */
export const framesFromLayouts = async (
  kit: BrandKit,
  jobs: Job[],
  placeFor: (i: number, job: Job) => { x: number; y: number },
  onProgress?: (done: number, total: number) => void
): Promise<{ frames: string[]; items: BoardItem[] }> => {
  const brand = brandCopyOf(kit);
  const theme = themeFor(kit);
  const palette = kit.resolvedDoc.palette
    .map((p) => p.value)
    .filter((v) => HEX6.test(v));
  const items: BoardItem[] = [];
  const frames: string[] = [];
  for (const [i, job] of jobs.entries()) {
    onProgress?.(i, jobs.length);
    const values = {
      ...defaultsOf(job.tool),
      layout: job.id,
      theme,
      ...job.values,
    };
    // biome-ignore lint/performance/noAwaitInLoops: each page waits on its faces and uploads its decorations; one at a time keeps the order and the uploads few
    await layoutFontsReady(values, brand);
    const pictureUrl = job.tool.brandImage?.(values, brand) ?? null;
    const made = await layoutFrame({
      ctx: { brand, height: job.h, image: null, palette, width: job.w },
      logoKit: { id: kit.id, logos: kit.resolvedDoc.logos },
      pictureUrl,
      swatches: paletteSwatches(kit.resolvedDoc.palette, `${kit.id}-`) ?? [],
      title: `${kit.name} · ${job.label}`,
      tool: job.tool,
      upload,
      values,
    });
    // Kept on the frame, so "Edit in Studio" reopens the page as it was made.
    const composition = {
      ...made,
      recipe: {
        image: pictureUrl,
        size: { h: job.h, w: job.w },
        tool: job.tool.id,
        values,
      },
    };
    const placed = compositionOnBoard(composition, placeFor(i, job), items);
    const [frame] = placed;
    if (frame) {
      frames.push(frame.id);
    }
    items.push(...placed);
  }
  onProgress?.(jobs.length, jobs.length);
  return { frames, items };
};

export const makeGuidePages = async (
  kit: BrandKit,
  onProgress?: (done: number, total: number) => void
): Promise<{ boardId: string; pages: GuidePage[] }> => {
  const rows = Math.ceil(GUIDE_LAYOUTS.length / COLUMNS);
  const printTop = rows * (PAGE.h + GAP) + GAP;
  const { frames, items } = await framesFromLayouts(
    kit,
    jobsFor(),
    (i, job) => spot(i, job, printTop),
    onProgress
  );
  const board = await boardsApi.create(`${kit.name} — Brand guidelines`);
  await boardsApi.update(board.id, { items });
  const made = frames.map((frameId) => ({ boardId: board.id, frameId }));
  const fresh = await brandKitsApi.get(kit.id);
  // The new set replaces the pages layouts made before; pages added to the
  // guide by hand (a flyer, a post) stay, after it.
  const kept = await handAdded(fresh.doc.guidelinePages, kit.name);
  const pages = [...made, ...kept];
  await brandKitsApi.save(kit.id, { ...fresh.doc, guidelinePages: pages });
  return { boardId: board.id, pages };
};

/** Names a layout gives the frames it makes: its label, or the kit's · label. */
const LAYOUT_LABELS = [
  ...GUIDE_LAYOUTS.map((l) => l.label),
  ...PRINT_PIECES.map((p) => p.label),
];

/** Whether a frame was made from a guideline or print layout. */
const fromLayout = (frame: BoardItem, kitName: string): boolean => {
  const tool = (frame.config?.studio as { tool?: unknown } | undefined)?.tool;
  if (tool === guideLayoutsTool.id || tool === brandLayoutsTool.id) {
    return true;
  }
  const name = (frame.body ?? "").replace(`${kitName} · `, "");
  return LAYOUT_LABELS.some((label) => name.startsWith(label));
};

/** The guide's pages that weren't made from a layout, in their order. */
const handAdded = async (
  pages: GuidePage[],
  kitName: string
): Promise<GuidePage[]> => {
  const ids = [...new Set(pages.map((p) => p.boardId))];
  const boards = await Promise.all(
    ids.map((id) => boardsApi.get(id).catch(() => null))
  );
  return pages.filter((page) => {
    const board = boards.find((b) => b?.id === page.boardId);
    const frame = board?.items?.find((i) => i.id === page.frameId);
    return frame ? !fromLayout(frame, kitName) : false;
  });
};
