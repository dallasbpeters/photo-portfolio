import { BLANK_ITEM } from "../../../components/admin/boardEditor/placement";
import type { LogoEntry } from "../../../config/brandKit";
import { MAX_FONT_SIZE, MIN_FONT_SIZE } from "../../../config/canvas";
import { isFontRef } from "../../../config/fontRef";
import { linkKitLogos } from "../../../config/logoSet";
import { newStack } from "../../../config/stackLayout";
import { findFont } from "../../../config/theme";
import type { BoardItem } from "../../../types";
import type { DrawingConfig } from "../../drawing/drawing";
import { NO_FILL } from "../../drawing/drawing";
import { newItemId } from "../../io/newItemId";
import type { StudioComposition } from "../composition";
import { OUTLINE_FONTS } from "../generators/outlineFonts";
import { svgDoc } from "../rng";
import type { ImageTool, RenderContext, StudioValues } from "../types";
import { withCopyRoles, withPaletteLinks } from "./frameTags";
import { LOGO_SLOT } from "./layoutControls";
import { faceOf, type Op, recording } from "./tape";

/**
 * A layout made into a designed frame: the same drawing, run with the tape
 * on (tape.ts), its parts turned into the board's own layers. Words become
 * text layers in the face, size, color and spacing they were drawn in, so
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
  // One of the site's own families ("plus-jakarta-sans"), as the board names
  // it: dropped here before, so those words fell back to the board's face.
  const own = findFont(family);
  if (own) {
    return own.id;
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

type StackStart = Extract<Op, { kind: "stackStart" }>;

/**
 * The auto-layout box round a column of parts: no fill, no border, its
 * children lined up down it at the gap the layout set them (stackLayout.ts).
 */
const stackBox = (op: StackStart, children: string[]): BoardItem => {
  const stack = {
    ...newStack(children),
    gap: Math.round(op.gap),
    padding: { bottom: 0, left: 0, right: 0, top: 0 },
  };
  return {
    ...BLANK_ITEM,
    // As wide as its words' layers are (TEXT_ROOM), so none wraps afresh.
    ...round({ height: 1, width: op.w * TEXT_ROOM, x: op.x, y: op.y }),
    config: {
      fill: NO_FILL,
      radius: 0,
      stack,
      stroke: "#00000000",
      strokeWidth: 0,
      tool: "rect",
    },
    id: newItemId(),
    kind: "drawing",
    z: 0,
  } as BoardItem;
};

/** One drawn part as a layer, or null for SVG (gathered separately). */
const itemOf = (
  op: Op,
  urlOf: (slot: number) => string | null
): Item | Item[] | null => {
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
    case "photo":
      return photoItem(op, urlOf);
    default:
      return null;
  }
};

/** A photo part: the picture, a placeholder box, or nothing for a lost logo. */
function photoItem(
  op: Extract<Op, { kind: "photo" }>,
  urlOf: (slot: number) => string | null
): Item | Item[] | null {
  const box = { height: op.h, width: op.w, x: op.x, y: op.y };
  const pictureUrl = op.url ?? urlOf(op.slot ?? 0);
  // A logo that has no lasting address is left off, not drawn as a box.
  if (!pictureUrl && op.slot === LOGO_SLOT) {
    return null;
  }
  if (!pictureUrl) {
    return shape(box, {
      fill: op.empty,
      radius: op.radius,
      tool: op.shape === "circle" ? "ellipse" : "rect",
    });
  }
  const radius = op.shape === "circle" ? op.w / 2 : op.radius;
  const pic = picture(box, pictureUrl, {
    ...(op.fit === "contain" ? { fit: "contain" } : {}),
    ...(radius > 0 ? { radius: Math.round(radius) } : {}),
  });
  if (!op.border) {
    return pic;
  }
  // The border as a shape of its own over the picture, to edit apart.
  const edge = shape(box, {
    fill: NO_FILL,
    radius: op.radius,
    stroke: op.borderColor ?? op.empty,
    strokeWidth: Math.round(op.border),
    tool: op.shape === "circle" ? "ellipse" : "rect",
  });
  return [pic, edge];
}

/** The "photos" setting's addresses, in order. */
export const photoUrlsOf = (values: StudioValues): string[] =>
  String(values.photos ?? "")
    .split(",")
    .map((url) => url.trim())
    .filter((url) => url.startsWith("https://") || url.startsWith("http://"));

/**
 * The layout as a designed frame's layers. `pictureUrl` is the chosen
 * picture at an address that lasts; `upload` hosts the SVG pieces. With
 * `logoKit`, a picture of the kit's light or dark logo is a linked copy: it
 * follows the brand's choice (config/logoSet.ts).
 */
export const layoutFrame = async ({
  ctx,
  logoKit,
  pictureUrl,
  swatches = [],
  title,
  tool,
  upload,
  values,
}: {
  ctx: RenderContext;
  /** The brand the layout is for: its chosen logos are linked. */
  logoKit?: { id: string; logos: readonly LogoEntry[] } | null;
  /** The brand's colors with their tokens: a color of theirs is linked. */
  swatches?: { color: string; token?: string }[];
  pictureUrl: string | null;
  title: string;
  tool: ImageTool;
  upload: (file: File) => Promise<string>;
  values: StudioValues;
}): Promise<StudioComposition> => {
  const ops = recording(() => tool.render(values, ctx));
  // The main picture is slot 0; the "photos" setting's follow, in order.
  const more = photoUrlsOf(values);
  const urlOf = (slot: number) => {
    if (slot === LOGO_SLOT) {
      return ctx.logoUrl ?? null;
    }
    return slot === 0 ? pictureUrl : (more[slot - 1] ?? null);
  };
  const whole = { height: ctx.height, width: ctx.width, x: 0, y: 0 };
  // Each layer, in its place in the stack. Ids are given now, so a stack
  // can list the layers it holds.
  const runs: Promise<BoardItem>[] = [];
  const add = (item: Item | Promise<Item>) => {
    const id = newItemId();
    runs.push(Promise.resolve(item).then((it) => ({ ...it, id, z: 0 })));
    return id;
  };
  // Consecutive SVG pieces become one layer, in their place in the stack.
  let svg = "";
  const flush = () => {
    if (!svg) {
      return;
    }
    const doc = svgDoc(ctx.width, ctx.height, svg);
    svg = "";
    add(
      upload(
        new File([doc], "layout-decoration.svg", { type: "image/svg+xml" })
      ).then((url) => picture(whole, url, {}))
    );
  };
  // Open auto-layout stacks: where their box goes, and what they hold.
  const open: { at: number; children: string[]; op: StackStart }[] = [];
  for (const op of ops) {
    if (op.kind === "svg") {
      svg += op.svg;
      continue;
    }
    flush();
    if (op.kind === "stackStart") {
      // A placeholder now, so the box sits under what it holds.
      open.push({ at: runs.length, children: [], op });
      runs.push(Promise.resolve({} as BoardItem));
      continue;
    }
    if (op.kind === "stackEnd") {
      const done = open.pop();
      if (done) {
        runs[done.at] = Promise.resolve(stackBox(done.op, done.children));
      }
      continue;
    }
    const made = itemOf(op, urlOf);
    for (const item of [made ?? []].flat()) {
      const id = add(item);
      open.at(-1)?.children.push(id);
    }
  }
  flush();
  const made = (await Promise.all(runs)).filter((i) => i.kind);
  // Each text labelled with its job; each brand color linked (frameTags.ts).
  const colored = withPaletteLinks(
    withCopyRoles(made, tool.shownWords?.(values, ctx.brand ?? null) ?? {}),
    swatches
  );
  const items = logoKit
    ? linkKitLogos(colored, logoKit.id, logoKit.logos)
    : colored;
  return {
    height: ctx.height,
    items: items.map((item, z) => ({ ...item, z })),
    title,
    width: ctx.width,
  };
};
