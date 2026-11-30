import {
  type ItemSizes,
  layoutStacks,
  newStack,
  type StackConfig,
  stackOf,
} from "../../../config/stackLayout";
import { BLANK_ITEM } from "../../components/admin/boardEditor/placement";
import type { BoardItem, BoardWire } from "../../types";
import { NO_FILL } from "../drawing/drawing";
import { newItemId } from "../io/newItemId";
import { outputImagesOf } from "../itemOutput";
import { makeStack, withStack } from "../stack/stackCommands";
import { emptySpot } from "./boardSummary";

/**
 * The agent's design tools (config/canvasAgent.ts): looking at a picture,
 * and building frames with auto layout (config/stackLayout.ts).
 *
 * A frame is built as ordinary board items — a frame, a box (a stack) inside
 * it, and texts, pictures and smaller boxes inside that — so every piece
 * stays editable, and the board's own stack layout places them, exactly as
 * when a person makes a stack from a selection.
 */

interface Graph {
  items: BoardItem[];
  wires: BoardWire[];
}

export interface DesignToolContext {
  change: (next: BoardItem[]) => void;
  /** A designed frame drawn as one picture and uploaded, where the board has it. */
  frameImage?: (
    frameId: string
  ) => Promise<{ height: number; url: string; width: number }>;
  read: () => Graph;
}

type Input = Record<string, unknown>;

const HEX = /^#[\da-f]{6}([\da-f]{2})?$/i;
const HTTPS = /^https:\/\//i;
/** How deep boxes may nest, and how many items one call may make. */
const MAX_DEPTH = 6;
const MAX_PIECES = 120;
const DEFAULT_FONT = 32;
const DEFAULT_PICTURE = 400;

const numberIn = (
  value: unknown,
  min: number,
  max: number
): number | undefined =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.round(Math.min(max, Math.max(min, value)))
    : undefined;

const bagOf = (value: unknown): Input =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Input)
    : {};

const find = (graph: Graph, id: unknown): BoardItem => {
  const item = graph.items.find((i) => i.id === id);
  if (!item) {
    throw new Error(`There is no item ${String(id)} on the board`);
  }
  return item;
};

const colorOf = (value: unknown, what: string): string | undefined => {
  if (value === undefined || value === null || value === "none") {
    return;
  }
  if (typeof value !== "string" || !HEX.test(value)) {
    throw new Error(`${what} is a hex such as #041045, or none`);
  }
  return value;
};

/* ------------------------------------------------------------------ */
/* analyze_image                                                       */
/* ------------------------------------------------------------------ */

/**
 * The picture's address and what the board knows about it. The endpoint
 * (api/_lib/canvasAgent.ts) puts the picture itself in front of Claude.
 */
const analyzeImage = async (
  ctx: DesignToolContext,
  input: Input,
  graph: Graph
) => {
  const item = find(graph, input.itemId);
  let picture: string | null = outputImagesOf(item, graph)[0] ?? null;
  let size = { height: Math.round(item.height), width: Math.round(item.width) };
  if (!picture && item.kind === "frame") {
    if (!ctx.frameImage) {
      throw new Error("This board cannot draw a frame as a picture here");
    }
    const drawn = await ctx.frameImage(item.id);
    picture = drawn.url;
    size = { height: drawn.height, width: drawn.width };
  }
  if (!(picture && HTTPS.test(picture))) {
    throw new Error("That item has no picture to look at yet");
  }
  return {
    itemId: item.id,
    kind: item.kind,
    picture,
    question: typeof input.question === "string" ? input.question : undefined,
    size,
    text: item.body?.trim() || undefined,
  };
};

/* ------------------------------------------------------------------ */
/* make_autolayout_frame                                               */
/* ------------------------------------------------------------------ */

/** A stack's settings from the input, on top of a stack's defaults. */
export const stackSettingsOf = (
  input: Input,
  base: StackConfig
): StackConfig => {
  const pad = numberIn(input.padding, 0, 2000);
  return {
    ...base,
    align:
      input.align === "center" ||
      input.align === "end" ||
      input.align === "start"
        ? input.align
        : base.align,
    direction:
      input.direction === "horizontal" || input.direction === "vertical"
        ? input.direction
        : base.direction,
    gap: numberIn(input.gap, 0, 2000) ?? base.gap,
    ...(input.justify === "between" ||
    input.justify === "center" ||
    input.justify === "end" ||
    input.justify === "start"
      ? { justify: input.justify }
      : {}),
    padding:
      pad === undefined
        ? base.padding
        : { bottom: pad, left: pad, right: pad, top: pad },
  };
};

/** The rectangle under a stack: its fill and corners. */
const boxConfig = (input: Input, stack: StackConfig) => ({
  fill: colorOf(input.fill, "fill") ?? NO_FILL,
  radius: numberIn(input.radius, 0, 1000) ?? 0,
  stack,
  stroke: "#00000000",
  strokeWidth: 0,
  tool: "rect",
});

interface Built {
  /** Every item made, the box itself first. */
  items: BoardItem[];
  root: BoardItem;
}

/** Builds pieces with a running count, so one call cannot make too many. */
class Builder {
  private count = 0;
  private z: number;
  private readonly graph: Graph;

  constructor(graph: Graph, z: number) {
    this.graph = graph;
    this.z = z;
  }

  private next(): number {
    this.count += 1;
    if (this.count > MAX_PIECES) {
      throw new Error(`A frame can have at most ${MAX_PIECES} pieces`);
    }
    this.z += 1;
    return this.z;
  }

  text(spec: Input, at: { x: number; y: number }): BoardItem {
    const words = typeof spec.text === "string" ? spec.text.trim() : "";
    if (!words) {
      throw new Error("A text child needs text");
    }
    const fontSize = numberIn(spec.fontSize, 8, 400) ?? DEFAULT_FONT;
    const weight = numberIn(spec.weight, 100, 900);
    const color = colorOf(spec.color, "A text's color");
    const align =
      spec.align === "center" || spec.align === "right" || spec.align === "left"
        ? spec.align
        : null;
    return {
      ...BLANK_ITEM,
      body: words,
      fontSize,
      height: Math.round(fontSize * 1.4),
      id: newItemId(),
      kind: "text",
      textStyle: {
        align,
        color: color ?? null,
        family: null,
        italic: null,
        letterSpacing: null,
        lineHeight: null,
        transform: null,
        weight: weight ?? null,
      },
      width: Math.max(24, Math.round(words.length * fontSize * 0.55)),
      x: at.x,
      y: at.y,
      z: this.next(),
    } as BoardItem;
  }

  image(spec: Input, at: { x: number; y: number }): BoardItem {
    let url = typeof spec.url === "string" ? spec.url : null;
    let photoId: string | null = null;
    if (typeof spec.sourceItemId === "string") {
      const source = find(this.graph, spec.sourceItemId);
      url = outputImagesOf(source, this.graph)[0] ?? null;
      photoId = source.kind === "photo" ? source.photoId : null;
    }
    if (!(url && HTTPS.test(url))) {
      throw new Error("A picture child needs a sourceItemId or an https url");
    }
    return {
      ...BLANK_ITEM,
      height: numberIn(spec.height, 1, 20_000) ?? DEFAULT_PICTURE,
      id: newItemId(),
      imageUrl: url,
      kind: photoId ? "photo" : "reference",
      photoId,
      thumbUrl: url,
      width: numberIn(spec.width, 1, 20_000) ?? DEFAULT_PICTURE,
      x: at.x,
      y: at.y,
      z: this.next(),
    } as BoardItem;
  }

  /** A box and everything in it, nested boxes included. */
  stack(
    spec: Input,
    at: { x: number; y: number },
    depth: number,
    width?: number
  ): Built {
    if (depth > MAX_DEPTH) {
      throw new Error(`Boxes can nest at most ${MAX_DEPTH} deep`);
    }
    const z = this.next();
    const made: BoardItem[] = [];
    const ids: string[] = [];
    // A box inside this one fills it, unless it was given its own width.
    const sizes: Record<string, ItemSizes> = {};
    const kids = Array.isArray(spec.children) ? spec.children : [];
    for (const raw of kids) {
      const kid = bagOf(raw);
      if (kid.type === "stack") {
        const own = numberIn(kid.width, 1, 20_000);
        const inner = this.stack(kid, at, depth + 1, own);
        made.push(...inner.items);
        ids.push(inner.root.id);
        if (!own) {
          sizes[inner.root.id] = { w: "fill" };
        }
      } else if (kid.type === "image") {
        const pic = this.image(kid, at);
        made.push(pic);
        ids.push(pic.id);
      } else {
        const words = this.text(kid, at);
        made.push(words);
        ids.push(words.id);
      }
    }
    const stack: StackConfig = {
      ...stackSettingsOf(spec, newStack(ids)),
      ...(Object.keys(sizes).length > 0 ? { items: sizes } : {}),
      sizeW: "fixed" as const,
      ...(numberIn(spec.height, 1, 20_000) ? { sizeH: "fixed" as const } : {}),
    };
    const root = {
      ...BLANK_ITEM,
      config: boxConfig(spec, stack) as unknown as Record<string, unknown>,
      height: numberIn(spec.height, 1, 20_000) ?? 1,
      id: newItemId(),
      kind: "drawing",
      rotation: 0,
      textStyle: null,
      width: width ?? 1,
      x: at.x,
      y: at.y,
      z,
    } as BoardItem;
    return { items: [root, ...made], root };
  }
}

/** The box of an item as the result reports it. */
const boxOfItem = (item: BoardItem) => ({
  h: Math.round(item.height),
  id: item.id,
  kind: item.kind,
  text: item.body?.trim() || undefined,
  w: Math.round(item.width),
  x: Math.round(item.x),
  y: Math.round(item.y),
});

const makeAutolayoutFrame = (
  ctx: DesignToolContext,
  input: Input,
  graph: Graph
) => {
  const width = numberIn(input.width, 24, 20_000);
  if (!width) {
    throw new Error("width is required");
  }
  if (!(Array.isArray(input.children) && input.children.length > 0)) {
    throw new Error("children is required: at least one text, picture or box");
  }
  const spot = emptySpot(graph.items);
  const at = {
    x: numberIn(input.x, -1e6, 1e6) ?? spot.x,
    y: numberIn(input.y, -1e6, 1e6) ?? spot.y,
  };
  const topZ = Math.max(0, ...graph.items.map((i) => i.z));
  const built = new Builder(graph, topZ + 1).stack(
    { ...input, height: input.height },
    at,
    0,
    width
  );
  // Laid out once here, so the frame can be sized to what the box needs and
  // the result can say where everything really is.
  const laid = layoutStacks([...graph.items, ...built.items]);
  const ids = new Set(built.items.map((i) => i.id));
  const pieces = laid.filter((i) => ids.has(i.id));
  const root = pieces.find((i) => i.id === built.root.id) ?? built.root;
  const frame: BoardItem = {
    ...BLANK_ITEM,
    body: typeof input.title === "string" ? input.title : "",
    height: numberIn(input.height, 1, 20_000) ?? Math.round(root.height),
    id: newItemId(),
    kind: "frame",
    width,
    x: at.x,
    y: at.y,
    z: 0,
  } as BoardItem;
  const others = laid.filter((i) => !ids.has(i.id));
  ctx.change([...others, frame, ...pieces]);
  return {
    frame: boxOfItem(frame),
    items: pieces.map(boxOfItem),
    stackId: root.id,
  };
};

/* ------------------------------------------------------------------ */
/* set_autolayout                                                      */
/* ------------------------------------------------------------------ */

const setAutolayout = (ctx: DesignToolContext, input: Input, graph: Graph) => {
  if (typeof input.stackId === "string") {
    const box = find(graph, input.stackId);
    const stack = stackOf(box);
    if (!stack) {
      throw new Error("That item is not an auto-layout box");
    }
    const patch = withStack(box, stackSettingsOf(input, stack));
    const config = {
      ...patch.config,
      ...(input.fill === undefined
        ? {}
        : { fill: colorOf(input.fill, "fill") ?? NO_FILL }),
      ...(input.radius === undefined
        ? {}
        : { radius: numberIn(input.radius, 0, 1000) ?? 0 }),
    };
    const next = layoutStacks(
      graph.items.map((i) => (i.id === box.id ? { ...i, config } : i))
    );
    ctx.change(next);
    const kids = new Set(stack.children);
    return {
      items: next.filter((i) => kids.has(i.id)).map(boxOfItem),
      stack: boxOfItem(find({ ...graph, items: next }, box.id)),
    };
  }
  const ids = Array.isArray(input.itemIds)
    ? input.itemIds.filter((id): id is string => typeof id === "string")
    : [];
  if (ids.length === 0) {
    throw new Error("Give itemIds to put in a box, or a stackId to change");
  }
  for (const id of ids) {
    if (find(graph, id).kind === "frame") {
      throw new Error(
        "A frame cannot go in a box; give the items inside it instead"
      );
    }
  }
  const made = makeStack(graph.items, ids);
  if (!made) {
    throw new Error("None of those items can go in a box");
  }
  const box = find({ ...graph, items: made.items }, made.id);
  const stack = stackOf(box) as StackConfig;
  // The order given wins over the reading order makeStack guessed.
  const ordered = {
    ...stack,
    children: ids.filter((id) => stack.children.includes(id)),
  };
  const patch = withStack(box, stackSettingsOf(input, ordered));
  const next = layoutStacks(
    made.items.map((i) =>
      i.id === box.id
        ? {
            ...i,
            config: {
              ...patch.config,
              fill: colorOf(input.fill, "fill") ?? NO_FILL,
              radius: numberIn(input.radius, 0, 1000) ?? 0,
            },
          }
        : i
    )
  );
  ctx.change(next);
  const kids = new Set(ids);
  return {
    items: next.filter((i) => kids.has(i.id)).map(boxOfItem),
    stack: boxOfItem(find({ ...graph, items: next }, made.id)),
    stackId: made.id,
  };
};

export const DESIGN_TOOLS: Record<
  string,
  (ctx: DesignToolContext, input: Input, graph: Graph) => unknown
> = {
  analyze_image: analyzeImage,
  make_autolayout_frame: makeAutolayoutFrame,
  set_autolayout: setAutolayout,
};
