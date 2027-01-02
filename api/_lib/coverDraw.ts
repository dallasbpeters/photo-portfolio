import type { CoverModel } from "../../config/coverModels.js";
import type { CoverColors, CoverSize } from "../../config/coverScene.js";
import {
  GPT_SHAPES,
  nearestShape,
  type Shape,
} from "../../config/coverShapes.js";

/**
 * What each cover model is sent (config/coverModels.ts): the endpoint, and a
 * body in the shape that endpoint takes. Pure, so a wrong field is caught by
 * a test rather than by a bill.
 */

export interface CoverCall {
  body: Record<string, unknown>;
  endpoint: string;
  /** The picture that comes back is still to be traced into an SVG. */
  trace?: boolean;
}

interface Drawing {
  colors: CoverColors;
  model: CoverModel;
  /** The brand's colors, as hex, for a model that takes them as values. */
  palette: readonly string[];
  /** Pictures to send: references, or the cover being changed. */
  pictures: readonly string[];
  prompt: string;
  size: CoverSize;
}

const rgb = (hex: string) => ({
  b: Number.parseInt(hex.slice(5, 7), 16),
  g: Number.parseInt(hex.slice(3, 5), 16),
  r: Number.parseInt(hex.slice(1, 3), 16),
});

/** The shapes Nano Banana takes by name. */
const NANO_SHAPES: readonly (Shape & { ratio: string })[] = [
  { h: 1, ratio: "8:1", w: 8 },
  { h: 1, ratio: "4:1", w: 4 },
  { h: 9, ratio: "21:9", w: 21 },
  { h: 9, ratio: "16:9", w: 16 },
  { h: 2, ratio: "3:2", w: 3 },
  { h: 3, ratio: "4:3", w: 4 },
  { h: 4, ratio: "5:4", w: 5 },
  { h: 1, ratio: "1:1", w: 1 },
  { h: 5, ratio: "4:5", w: 4 },
  { h: 4, ratio: "3:4", w: 3 },
  { h: 3, ratio: "2:3", w: 2 },
  { h: 16, ratio: "9:16", w: 9 },
  { h: 4, ratio: "1:4", w: 1 },
];

/** And the ones Recraft does. */
const RECRAFT_SHAPES: readonly (Shape & { name: string })[] = [
  { h: 9, name: "landscape_16_9", w: 16 },
  { h: 3, name: "landscape_4_3", w: 4 },
  { h: 1, name: "square_hd", w: 1 },
  { h: 4, name: "portrait_4_3", w: 3 },
  { h: 16, name: "portrait_16_9", w: 9 },
];

/** The shape a model draws for a size: the nearest it knows. */
export const drawnShape = (model: CoverModel, size: CoverSize): Shape => {
  switch (model.id) {
    case "nano":
      return nearestShape(NANO_SHAPES, size);
    case "recraft":
    case "recraft-pro":
      return nearestShape(RECRAFT_SHAPES, size);
    default:
      return nearestShape(GPT_SHAPES, size);
  }
};

const GPT = "openai/gpt-image-2.6/sunburst";

/**
 * GPT Image writes an SVG itself from words alone. Sent pictures it can't:
 * that endpoint takes every format but "svg", so it draws the cover as a
 * picture, which is then traced. WebP, as the tracer takes no file over 5 MB.
 */
const gptCall = ({ model, pictures, prompt, size }: Drawing): CoverCall => {
  const { h, w } = nearestShape(GPT_SHAPES, size);
  const body = {
    image_size: { height: h, width: w },
    num_images: 1,
    output_format: model.format,
    prompt,
    quality: "high",
  };
  if (pictures.length === 0) {
    return { body, endpoint: `${GPT}/text-to-image` };
  }
  const edit = { ...body, image_urls: pictures };
  return model.format === "svg"
    ? {
        body: { ...edit, output_compression: 95, output_format: "webp" },
        endpoint: `${GPT}/edit`,
        trace: true,
      }
    : { body: edit, endpoint: `${GPT}/edit` };
};

/** A finished picture, as vector shapes. */
export const traceCall = (pictureUrl: string): CoverCall => ({
  body: { image_url: pictureUrl },
  endpoint: "fal-ai/recraft/vectorize",
});

const nanoCall = ({ pictures, prompt, size }: Drawing): CoverCall => ({
  body: {
    aspect_ratio: nearestShape(NANO_SHAPES, size).ratio,
    ...(pictures.length > 0 ? { image_urls: pictures } : {}),
    num_images: 1,
    output_format: "png",
    prompt,
    resolution: "2K",
  },
  endpoint: `google/nano-banana-3${pictures.length > 0 ? "/edit" : ""}`,
});

/** fal refuses a longer list of colors, though its pages don't say so. */
const RECRAFT_COLORS = 10;

/** How far apart two colors are, as points in RGB. */
const apart = (a: string, b: string): number => {
  const [x, y] = [rgb(a), rgb(b)];
  return Math.hypot(x.r - y.r, x.g - y.g, x.b - y.b);
};

/**
 * The colors to send when a brand has more than the model takes: the ones a
 * cover is built from, then always the one least like those already in, so
 * what is left out is the third near-white and not the brand's only purple.
 * The prompt still names every one.
 */
export const spreadOfColors = (
  first: readonly string[],
  palette: readonly string[],
  limit: number
): string[] => {
  const picked = [...new Set(first.map((hex) => hex.toLowerCase()))];
  const rest = new Set(palette.map((hex) => hex.toLowerCase()));
  const nearest = (hex: string) =>
    Math.min(...picked.map((other) => apart(hex, other)));
  while (picked.length < limit) {
    const [next] = [...rest]
      .filter((hex) => !picked.includes(hex))
      .sort((a, b) => nearest(b) - nearest(a));
    if (!next) {
      break;
    }
    picked.push(next);
  }
  return picked.slice(0, limit);
};

/** Recraft takes the brand's colors as values, and the ground on its own. */
const recraftCall = (drawing: Drawing): CoverCall => {
  const { colors, model, palette, pictures, prompt, size } = drawing;
  const ground = colors.ground.toLowerCase();
  const wanted = spreadOfColors(
    [colors.main, colors.second, colors.accent],
    palette.filter((hex) => hex.toLowerCase() !== ground),
    RECRAFT_COLORS
  );
  const body = {
    background_color: rgb(colors.ground),
    colors: wanted.map(rgb),
    image_size: nearestShape(RECRAFT_SHAPES, size).name,
    prompt,
  };
  if (model.id === "recraft-pro") {
    return { body, endpoint: "fal-ai/recraft/v4.1/pro/text-to-vector" };
  }
  return pictures.length > 0
    ? {
        body: { ...body, image_urls: pictures },
        endpoint: "recraft/v4/style/text-to-vector",
      }
    : { body, endpoint: "fal-ai/recraft/v4.1/text-to-vector" };
};

export const coverCall = (drawing: Drawing): CoverCall => {
  switch (drawing.model.id) {
    case "nano":
      return nanoCall(drawing);
    case "recraft":
    case "recraft-pro":
      return recraftCall(drawing);
    default:
      return gptCall(drawing);
  }
};

const SVG_OPEN = /<svg\b[^>]*>/i;
const VIEW_BOX = /\bviewBox\s*=\s*["']([^"']+)["']/i;
const SIDE = {
  height: /\sheight\s*=\s*["']([\d.]+)(?:px)?["']/i,
  width: /\swidth\s*=\s*["']([\d.]+)(?:px)?["']/i,
};
const REPLACED =
  /\s(?:width|height|viewBox|preserveAspectRatio)\s*=\s*(?:"[^"]*"|'[^']*')/gi;

/**
 * An SVG at exactly the size asked for. A vector model draws the nearest shape
 * it knows, so the picture fills ours and its overhang is cut off evenly.
 */
export const fitSvg = (svg: string, { h, w }: CoverSize): string => {
  const [open] = SVG_OPEN.exec(svg) ?? [];
  if (!open) {
    return svg;
  }
  const box =
    VIEW_BOX.exec(open)?.[1] ??
    `0 0 ${SIDE.width.exec(open)?.[1] ?? w} ${SIDE.height.exec(open)?.[1] ?? h}`;
  const bare = open.replace(REPLACED, "");
  const sized = bare.replace(
    "<svg",
    `<svg width="${w}" height="${h}" viewBox="${box}" preserveAspectRatio="xMidYMid slice"`
  );
  return svg.replace(open, () => sized);
};
