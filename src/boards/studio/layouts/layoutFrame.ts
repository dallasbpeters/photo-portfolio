import { MAX_FONT_SIZE, MIN_FONT_SIZE } from "../../../../config/canvas";
import { isFontRef } from "../../../../config/fontRef";
import { BLANK_ITEM } from "../../../components/admin/boardEditor/placement";
import type { BoardItem } from "../../../types";
import type { DrawingConfig } from "../../drawing/drawing";
import { newItemId } from "../../io/newItemId";
import type { StudioComposition } from "../composition";
import { OUTLINE_FONTS } from "../generators/outlineFonts";
import { svgDoc } from "../rng";
import type { ImageTool, RenderContext, StudioValues } from "../types";
import { faceOf, type Op, recording } from "./tape";

/**
 * A layout made into a designed frame: the same drawing, run with the tape
 * on (tape.ts), its parts turned into the board's own layers. Words become
 * text layers in the face, size, colour and spacing they were drawn in, so
 * they can be edited in the frame; boxes, circles and stars become shapes;
 * the picture a picture layer; a decoration or gradient one SVG layer.
 */

type Item = Omit<BoardItem, "id" | "z">;
interface Box {
  height: number;
  width: number;
  x: number;
  y: number;
}

const round = (b: Box): Box => ({
  height: Math.max(1, Math.round(b.height)),
  width: Math.max(1, Math.round(b.width)),
  x: Math.round(b.x),
  y: Math.round(b.y),
});

const shape = (box: Box, config: Partial<DrawingConfig>): Item => ({
  ...BLANK_ITEM,
  ...round(box),
  config: {
    stroke: "#00000000",
    strokeWidth: 0,
    ...config,
  } as unknown as Record<string, unknown>,
  kind: "drawing",
});

const picture = (box: Box, url: string, config: Record<string, unknown>) => ({
  ...BLANK_ITEM,
  ...round(box),
  config: Object.keys(config).length > 0 ? config : null,
  imageUrl: url,
  kind: "reference" as const,
  thumbUrl: url,
});

/** A face as the board names it: a bundled outline face is a Google one. */
const familyOf = (family: string): string | null => {
  if (isFontRef(family)) {
    return family;
  }
  return family in OUTLINE_FONTS ? `g:${family}` : null;
};

/** How much wider a text layer is than the words were set to: browsers set a hair wider. */
const TEXT_ROOM = 1.04;

const textItem = (op: Extract<Op, { kind: "text" }>): Item => {
  const face = op.font ? faceOf.get(op.font) : undefined;
  return {
    ...BLANK_ITEM,
    ...round({
      height: op.h + op.size * 0.3,
      width: op.w * TEXT_ROOM,
      x: op.align === "center" ? op.x - (op.w * (TEXT_ROOM - 1)) / 2 : op.x,
      y: op.y,
    }),
    body: op.text,
    fontSize: Math.round(
      Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, op.size))
    ),
    kind: "text",
    textStyle: {
      align: op.align,
      color: op.fill,
      family: face ? familyOf(face.family) : null,
      italic: null,
      letterSpacing: op.track || null,
      lineHeight: op.lead,
      transform: null,
      weight: face?.weight ?? null,
    },
  };
};

/** One drawn part as a layer, or null for SVG (gathered separately). */
const itemOf = (op: Op, pictureUrl: string | null): Item | null => {
  switch (op.kind) {
    case "text":
      return textItem(op);
    case "rect":
      return shape(
        { height: op.h, width: op.w, x: op.x, y: op.y },
        {
          fill: op.fill,
          radius: op.radius,
          tool: op.radius > 0 ? "rounded" : "rect",
        }
      );
    case "circle":
      return shape(
        { height: op.r * 2, width: op.r * 2, x: op.x - op.r, y: op.y - op.r },
        { fill: op.fill, tool: "ellipse" }
      );
    case "star":
      return shape(
        { height: op.r * 2, width: op.r * 2, x: op.x - op.r, y: op.y - op.r },
        { fill: op.fill, innerRatio: 0.45, sides: 5, tool: "star" }
      );
    case "photo": {
      const box = { height: op.h, width: op.w, x: op.x, y: op.y };
      if (!pictureUrl) {
        return shape(box, {
          fill: op.empty,
          radius: op.radius,
          tool: op.shape === "circle" ? "ellipse" : "rect",
        });
      }
      const radius = op.shape === "circle" ? op.w / 2 : op.radius;
      return picture(box, pictureUrl, {
        ...(op.fit === "contain" ? { fit: "contain" } : {}),
        ...(radius > 0 ? { radius: Math.round(radius) } : {}),
      });
    }
    default:
      return null;
  }
};

/**
 * The layout as a designed frame's layers. `pictureUrl` is the chosen
 * picture at an address that lasts; `upload` hosts the SVG pieces.
 */
export const layoutFrame = async ({
  ctx,
  pictureUrl,
  title,
  tool,
  upload,
  values,
}: {
  ctx: RenderContext;
  pictureUrl: string | null;
  title: string;
  tool: ImageTool;
  upload: (file: File) => Promise<string>;
  values: StudioValues;
}): Promise<StudioComposition> => {
  const ops = recording(() => tool.render(values, ctx));
  const whole = { height: ctx.height, width: ctx.width, x: 0, y: 0 };
  // Consecutive SVG pieces become one layer, in their place in the stack.
  const runs: (Item | Promise<Item>)[] = [];
  let svg = "";
  const flush = () => {
    if (!svg) {
      return;
    }
    const doc = svgDoc(ctx.width, ctx.height, svg);
    svg = "";
    runs.push(
      upload(
        new File([doc], "layout-decoration.svg", { type: "image/svg+xml" })
      ).then((url) => picture(whole, url, {}))
    );
  };
  for (const op of ops) {
    if (op.kind === "svg") {
      svg += op.svg;
      continue;
    }
    flush();
    const item = itemOf(op, pictureUrl);
    if (item) {
      runs.push(item);
    }
  }
  flush();
  const items = await Promise.all(runs);
  return {
    height: ctx.height,
    items: items.map((item, z) => ({ ...item, id: newItemId(), z })),
    title,
    width: ctx.width,
  };
};
