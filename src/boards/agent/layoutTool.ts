import { portfolioService } from "../../services/portfolioService";
import type { BoardItem, BoardWire } from "../../types";
import { outputImagesOf } from "../itemOutput";
import { compositionOnBoard } from "../studio/composition";
import type { BrandCopy } from "../studio/layouts/brandCopy";
import { layoutFrame } from "../studio/layouts/layoutFrame";
import { layoutFontsReady } from "../studio/layouts/layoutTool";
import { defaultsOf, IMAGE_TOOLS } from "../studio/tools";
import type { StudioValues } from "../studio/types";
import { emptySpot } from "./boardSummary";

/**
 * make_layout_frame: the Studio's "Add as frame", without the Studio open.
 *
 * The same steps useLayoutFrame.ts takes when the button is pressed — the
 * layout drawn with the tape on, its parts made into layers — with the
 * settings Claude chose in place of the panel's, in the board's brand.
 */

const MAX_SIDE = 4000;
const COPY_KEYS = ["body", "cta", "headline", "kicker"] as const;

const upload = async (file: File): Promise<string> =>
  (await portfolioService.uploadImageFile(file, undefined, "boards/studio"))
    .url;

/** The picture decoded, for the layouts that read its shape; null if not. */
const decoded = async (
  url: string | null
): Promise<HTMLImageElement | null> => {
  if (!url) {
    return null;
  }
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = url;
  try {
    await img.decode();
    return img;
  } catch {
    return null;
  }
};

const side = (value: unknown, what: string): number => {
  if (typeof value !== "number" || value < 100 || value > MAX_SIDE) {
    throw new Error(`${what} is a number of pixels, 100 to ${MAX_SIDE}`);
  }
  return Math.round(value);
};

export const makeLayoutFrameItems = async (
  input: Record<string, unknown>,
  graph: { items: BoardItem[]; wires: BoardWire[] },
  brand: {
    copy: BrandCopy | null;
    palette: string[];
    /** The brand's colors with their tokens, to link the frame's colors. */
    swatches?: { color: string; token?: string }[];
  }
): Promise<BoardItem[]> => {
  const tool = IMAGE_TOOLS.find((t) => t.id === input.tool);
  if (!(tool && tool.group === "Layouts")) {
    throw new Error("The tool is social-layouts or brand-layouts");
  }
  const layoutParam = tool.params.find((p) => p.key === "layout");
  const options = layoutParam?.type === "select" ? layoutParam.options : [];
  const chosen = options.find((o) => o.value === input.layout);
  if (!chosen) {
    throw new Error(
      `Unknown layout. Layouts: ${options.map((o) => o.value).join(", ")}`
    );
  }
  const width = side(input.width, "width");
  const height = side(input.height, "height");
  const source = graph.items.find((i) => i.id === input.pictureItemId);
  if (input.pictureItemId && !source) {
    throw new Error("There is no such picture on the board");
  }
  const pictureUrl = source ? (outputImagesOf(source, graph)[0] ?? null) : null;

  const values: StudioValues = {
    ...defaultsOf(tool.params),
    layout: chosen.value,
  };
  for (const key of COPY_KEYS) {
    if (typeof input[key] === "string") {
      values[key] = input[key] as string;
    }
  }
  await layoutFontsReady(values, brand.copy);
  const composition = await layoutFrame({
    ctx: {
      brand: brand.copy,
      height,
      image: await decoded(pictureUrl),
      palette: brand.palette,
      width,
    },
    pictureUrl,
    swatches: brand.swatches ?? [],
    title: `${chosen.label} ${width}×${height}`,
    tool,
    upload,
    values,
  });
  const spot = emptySpot(graph.items);
  const point = {
    x: typeof input.x === "number" ? Math.round(input.x) : spot.x,
    y: typeof input.y === "number" ? Math.round(input.y) : spot.y,
  };
  return compositionOnBoard(composition, point, graph.items);
};
