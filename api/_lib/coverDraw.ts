import type { CoverModel } from "../../config/coverModels.js";
import type { CoverColors, CoverSize } from "../../config/coverScene.js";

/**
 * What each cover model is sent (config/coverModels.ts): the endpoint, and a
 * body in the shape that endpoint takes. Pure, so a wrong field is caught by
 * a test rather than by a bill.
 */

export interface CoverCall {
  body: Record<string, unknown>;
  endpoint: string;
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

/** The shapes Nano Banana and Recraft name, nearest first for ours. */
const SHAPES: Record<string, { ratio: string; recraft: string }> = {
  cover: { ratio: "16:9", recraft: "landscape_16_9" },
  link: { ratio: "16:9", recraft: "landscape_16_9" },
  portrait: { ratio: "4:5", recraft: "portrait_4_3" },
  square: { ratio: "1:1", recraft: "square_hd" },
  story: { ratio: "9:16", recraft: "portrait_16_9" },
};

const shapeOf = (size: CoverSize) =>
  SHAPES[size.id] ?? { ratio: "16:9", recraft: "landscape_16_9" };

const gptCall = ({ model, pictures, prompt, size }: Drawing): CoverCall => ({
  body: {
    image_size: { height: size.h, width: size.w },
    ...(pictures.length > 0 ? { image_urls: pictures } : {}),
    num_images: 1,
    output_format: model.format,
    prompt,
    quality: "high",
  },
  endpoint: `openai/gpt-image-2.6/sunburst/${pictures.length > 0 ? "edit" : "text-to-image"}`,
});

const nanoCall = ({ pictures, prompt, size }: Drawing): CoverCall => ({
  body: {
    aspect_ratio: shapeOf(size).ratio,
    ...(pictures.length > 0 ? { image_urls: pictures } : {}),
    num_images: 1,
    output_format: "png",
    prompt,
    resolution: "2K",
  },
  endpoint: `google/nano-banana-3${pictures.length > 0 ? "/edit" : ""}`,
});

/** Recraft takes the brand's colors as values, and the ground on its own. */
const recraftCall = (drawing: Drawing): CoverCall => {
  const { colors, model, palette, pictures, prompt, size } = drawing;
  const wanted = [colors.main, colors.second, colors.accent, ...palette].map(
    (hex) => hex.toLowerCase()
  );
  const body = {
    background_color: rgb(colors.ground),
    colors: [...new Set(wanted)].map(rgb),
    image_size: shapeOf(size).recraft,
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
