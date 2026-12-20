import {
  DEFAULT_NODE_HEIGHT,
  DEFAULT_NODE_WIDTH,
  DEFAULT_TEXT_HEIGHT,
  DEFAULT_TEXT_WIDTH,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
} from "../../../config/canvas";
import {
  checkWire,
  containedBy,
  findInputPort,
  findOutputPort,
  withWire,
} from "../../../config/graph";
import { BROWSER_NODE_SIZE } from "../../../config/nodes/browser";
import {
  isNodeTypeId,
  NODE_TYPES,
  nodeTypeFor,
} from "../../../config/nodeTypes";
import { BLANK_ITEM } from "../../components/admin/boardEditor/placement";
import type { BoardItem, BoardWire } from "../../types";
import { newItemId } from "../io/newItemId";
import { outputImagesOf } from "../itemOutput";
import { boardSummary, emptySpot } from "./boardSummary";
import { CMS_TOOLS } from "./cmsTools";
import { DESIGN_TOOLS, type DesignToolContext } from "./designTools";
import { KIT_NODE_TOOLS, type KitNodeContext } from "./kitNodeTools";
import { MEMORY_TOOLS, type MemoryToolContext } from "./memoryTools";
import { STEER_TOOLS } from "./steerTools";

/**
 * The owner's tools (config/canvasAgent.ts), run in the board.
 *
 * Each one reads the board as it is now — `read()` is the editor's pending
 * state, current the moment the last edit was made, not the render before
 * it — and writes through `change` / `changeWires`, the same path a drag or
 * a paste takes. So each step is saved by the autosave and is one undo.
 *
 * A tool reports a mistake by throwing; the loop hands the message back to
 * Claude as an error result, and it tries again.
 */

export interface OwnerToolContext
  extends KitNodeContext,
    DesignToolContext,
    MemoryToolContext {
  /** The board's brand: its colors, and how it speaks (config/brandVoice). */
  brand: { colors: string[]; name: string; voice?: string } | null;
  change: (next: BoardItem[]) => void;
  changeWires: (next: BoardWire[]) => void;
  makeLayoutFrame: (
    input: Record<string, unknown>,
    graph: Graph
  ) => Promise<BoardItem[]>;
  read: () => Graph;
  runNode: (itemId: string) => Promise<void>;
  selected: () => string[];
}

interface Graph {
  items: BoardItem[];
  wires: BoardWire[];
}

type Input = Record<string, unknown>;

const HEX = /^#[\da-f]{6}([\da-f]{2})?$/i;
const HTTPS = /^https:\/\//i;

const numberOr = (value: unknown, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

const textOf = (value: unknown, what: string): string => {
  if (typeof value !== "string") {
    throw new Error(`${what} is required`);
  }
  return value;
};

const bagOf = (value: unknown): Input =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Input)
    : {};

const topZ = (items: BoardItem[]) =>
  Math.max(0, ...items.map((item) => item.z)) + 1;

const find = (graph: Graph, id: unknown): BoardItem => {
  const item = graph.items.find((i) => i.id === id);
  if (!item) {
    throw new Error(`There is no item ${String(id)} on the board`);
  }
  return item;
};

/** A box from the input, defaulting to the empty space beside the work. */
const boxOf = (input: Input, graph: Graph, w: number, h: number) => {
  const spot = emptySpot(graph.items);
  return {
    height: Math.max(1, Math.round(numberOr(input.height, h))),
    width: Math.max(1, Math.round(numberOr(input.width, w))),
    x: Math.round(numberOr(input.x, spot.x)),
    y: Math.round(numberOr(input.y, spot.y)),
  };
};

const add = (ctx: OwnerToolContext, graph: Graph, item: BoardItem) => {
  ctx.change([...graph.items, item]);
  return { id: item.id };
};

const addFrame = (ctx: OwnerToolContext, input: Input, graph: Graph) =>
  add(ctx, graph, {
    ...BLANK_ITEM,
    ...boxOf(input, graph, 1080, 1350),
    body: typeof input.title === "string" ? input.title : "",
    id: newItemId(),
    kind: "frame",
    z: 0,
  });

/** Markdown bold around the whole line, which board text would show as stars. */
const WRAPPED_BOLD = /^\*\*(.+)\*\*$/s;
const ALIGNS = new Set(["center", "left", "right"]);
const MIN_WEIGHT = 100;
const MAX_WEIGHT = 900;
/** How much taller than its size a line of text is, with room to breathe. */
const LINE_BOX = 1.4;

/** The text's style from the input, on top of what the item had. */
const styleOf = (input: Input, was: BoardItem["textStyle"], bold: boolean) => {
  const color = typeof input.color === "string" ? input.color : null;
  if (color && !HEX.test(color)) {
    throw new Error("A color is a hex such as #041045");
  }
  const weight =
    typeof input.weight === "number"
      ? Math.round(Math.min(MAX_WEIGHT, Math.max(MIN_WEIGHT, input.weight)))
      : null;
  const align =
    typeof input.align === "string" && ALIGNS.has(input.align)
      ? (input.align as "center" | "left" | "right")
      : null;
  return {
    ...emptyStyle,
    ...was,
    ...(color ? { color } : {}),
    ...(align ? { align } : {}),
    ...(weight || bold ? { weight: weight ?? 700 } : {}),
  };
};

/** Where a text item is, as the result reports it. */
const placed = (item: BoardItem) => ({
  fontSize: item.fontSize,
  height: item.height,
  id: item.id,
  weight: item.textStyle?.weight ?? null,
  width: item.width,
  x: item.x,
  y: item.y,
});

const setText = (ctx: OwnerToolContext, input: Input, graph: Graph) => {
  const raw = textOf(input.text, "text").trim();
  const wrapped = WRAPPED_BOLD.exec(raw);
  const text = wrapped?.[1] ?? raw;
  const fontSize =
    typeof input.fontSize === "number"
      ? Math.round(
          Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, input.fontSize))
        )
      : null;
  const tall = (size: number | null, h: number) =>
    typeof input.height === "number"
      ? Math.max(1, Math.round(input.height))
      : Math.max(h, Math.round((size ?? 0) * LINE_BOX));
  if (typeof input.itemId === "string") {
    const item = find(graph, input.itemId);
    if (!(item.kind === "text" || item.kind === "note")) {
      throw new Error("Only a text or note item has words to change");
    }
    const next: BoardItem = {
      ...item,
      body: text,
      fontSize: fontSize ?? item.fontSize,
      height: tall(fontSize ?? item.fontSize, item.height),
      textStyle: styleOf(input, item.textStyle, Boolean(wrapped)),
      width: Math.max(1, Math.round(numberOr(input.width, item.width))),
      x: Math.round(numberOr(input.x, item.x)),
      y: Math.round(numberOr(input.y, item.y)),
    };
    ctx.change(graph.items.map((i) => (i.id === item.id ? next : i)));
    return placed(next);
  }
  const box = boxOf(input, graph, DEFAULT_TEXT_WIDTH, DEFAULT_TEXT_HEIGHT);
  const item: BoardItem = {
    ...BLANK_ITEM,
    ...box,
    body: text,
    fontSize,
    height: tall(fontSize, box.height),
    id: newItemId(),
    kind: "text",
    textStyle: styleOf(input, null, Boolean(wrapped)),
    z: topZ(graph.items),
  };
  add(ctx, graph, item);
  return placed(item);
};

const emptyStyle = {
  align: null,
  color: null,
  family: null,
  italic: null,
  letterSpacing: null,
  lineHeight: null,
  transform: null,
  weight: null,
};

const placeImage = (ctx: OwnerToolContext, input: Input, graph: Graph) => {
  let url = typeof input.url === "string" ? input.url : null;
  let photoId: string | null = null;
  if (typeof input.sourceItemId === "string") {
    const source = find(graph, input.sourceItemId);
    url = outputImagesOf(source, graph)[0] ?? null;
    photoId = source.kind === "photo" ? source.photoId : null;
    if (!url) {
      throw new Error("That item has no picture yet");
    }
  }
  if (!(url && HTTPS.test(url))) {
    throw new Error("Give sourceItemId, or an https url");
  }
  return add(ctx, graph, {
    ...BLANK_ITEM,
    ...boxOf(input, graph, 800, 800),
    id: newItemId(),
    imageUrl: url,
    kind: photoId ? "photo" : "reference",
    photoId,
    thumbUrl: url,
    z: topZ(graph.items),
  });
};

const addNode = (ctx: OwnerToolContext, input: Input, graph: Graph) => {
  if (!isNodeTypeId(input.nodeType)) {
    throw new Error(
      `Unknown node type. Types: ${Object.keys(NODE_TYPES).join(", ")}`
    );
  }
  const browser = input.nodeType === "browser";
  return add(ctx, graph, {
    ...BLANK_ITEM,
    ...boxOf(
      input,
      graph,
      browser ? BROWSER_NODE_SIZE.width : DEFAULT_NODE_WIDTH,
      browser ? BROWSER_NODE_SIZE.height : DEFAULT_NODE_HEIGHT
    ),
    config: bagOf(input.config),
    id: newItemId(),
    kind: "op",
    nodeType: input.nodeType,
    runState: "idle",
    z: topZ(graph.items),
  });
};

const setNodeConfig = (ctx: OwnerToolContext, input: Input, graph: Graph) => {
  const item = find(graph, input.itemId);
  if (item.kind !== "op") {
    throw new Error("Only a node has settings");
  }
  ctx.change(
    graph.items.map((i) =>
      i.id === item.id
        ? { ...i, config: { ...i.config, ...bagOf(input.config) } }
        : i
    )
  );
  return { id: item.id };
};

/** The port to use: the one named, else the first that can take the value. */
const portsFor = (graph: Graph, input: Input) => {
  const source = find(graph, input.sourceItemId);
  const target = find(graph, input.targetItemId);
  const outKey =
    typeof input.sourcePort === "string" ? input.sourcePort : "out";
  const from = findOutputPort(source, outKey);
  const inputs = nodeTypeFor(target.nodeType)?.inputs ?? [];
  const inKey =
    typeof input.targetPort === "string"
      ? input.targetPort
      : (inputs.find((p) => !from || p.type === from.type)?.key ??
        (target.kind === "frame" ? "collect" : "image"));
  return { inKey, outKey, source, target };
};

const wire = (ctx: OwnerToolContext, input: Input, graph: Graph) => {
  const { inKey, outKey, source, target } = portsFor(graph, input);
  const candidate = {
    sourceItemId: source.id,
    sourcePort: outKey,
    targetItemId: target.id,
    targetPort: inKey,
  };
  const check = checkWire(graph.items, graph.wires, candidate);
  if (!check.ok) {
    throw new Error(check.reason);
  }
  if (!findInputPort(target, inKey)) {
    throw new Error("That is not an input");
  }
  const next = { ...candidate, id: newItemId() };
  ctx.changeWires(withWire(graph.items, graph.wires, next));
  return { id: next.id };
};

const runNode = async (ctx: OwnerToolContext, input: Input, graph: Graph) => {
  const item = find(graph, input.itemId);
  if (!nodeTypeFor(item.nodeType)?.capability) {
    throw new Error("That node holds a value; it has nothing to run");
  }
  await ctx.runNode(item.id);
  const after = ctx.read().items.find((i) => i.id === item.id);
  return {
    id: item.id,
    pictures: after ? outputImagesOf(after, ctx.read()).slice(0, 4) : [],
    runError: after?.runError ?? null,
    runState: after?.runState ?? null,
  };
};

const moveItems = (ctx: OwnerToolContext, input: Input, graph: Graph) => {
  const moves = Array.isArray(input.moves) ? input.moves.map(bagOf) : [];
  const shift = new Map<string, Partial<BoardItem>>();
  for (const move of moves) {
    const item = find(graph, move.itemId);
    const x = Math.round(numberOr(move.x, item.x));
    const y = Math.round(numberOr(move.y, item.y));
    if (item.kind === "frame" && input.withContents !== false) {
      for (const inside of containedBy(item, graph.items)) {
        shift.set(inside.id, {
          x: inside.x + x - item.x,
          y: inside.y + y - item.y,
        });
      }
    }
    shift.set(item.id, {
      height: Math.max(1, Math.round(numberOr(move.height, item.height))),
      width: Math.max(1, Math.round(numberOr(move.width, item.width))),
      x,
      y,
    });
  }
  ctx.change(
    graph.items.map((i) => (shift.has(i.id) ? { ...i, ...shift.get(i.id) } : i))
  );
  return { moved: shift.size };
};

const deleteItems = (ctx: OwnerToolContext, input: Input, graph: Graph) => {
  const ids = new Set(
    (Array.isArray(input.itemIds) ? input.itemIds : []).filter(
      (id): id is string => typeof id === "string"
    )
  );
  ctx.change(graph.items.filter((i) => !ids.has(i.id)));
  ctx.changeWires(
    graph.wires.filter(
      (w) => !(ids.has(w.sourceItemId) || ids.has(w.targetItemId))
    )
  );
  return { removed: ids.size };
};

const makeLayoutFrame = async (
  ctx: OwnerToolContext,
  input: Input,
  graph: Graph
) => {
  const group = await ctx.makeLayoutFrame(input, graph);
  // Read again: the layout took a moment, and the board may have moved on.
  ctx.change([...ctx.read().items, ...group]);
  return { frameId: group[0]?.id, layers: group.length - 1 };
};

const TOOLS: Record<
  string,
  (ctx: OwnerToolContext, input: Input, graph: Graph) => unknown
> = {
  add_frame: addFrame,
  add_node: addNode,
  delete_items: deleteItems,
  make_layout_frame: makeLayoutFrame,
  move_items: moveItems,
  place_image: placeImage,
  read_board: (ctx, _input, graph) =>
    boardSummary(graph, { brand: ctx.brand, selected: ctx.selected() }),
  run_node: runNode,
  set_node_config: setNodeConfig,
  set_text: setText,
  wire,
  ...KIT_NODE_TOOLS,
  ...DESIGN_TOOLS,
  ...MEMORY_TOOLS,
  ...STEER_TOOLS,
  ...CMS_TOOLS,
};

/** Runs one owner tool call; the result goes back to Claude as JSON. */
export const runOwnerTool = async (
  ctx: OwnerToolContext,
  name: string,
  input: unknown
): Promise<unknown> => {
  const tool = TOOLS[name];
  if (!tool) {
    throw new Error(`There is no tool called ${name}`);
  }
  return await tool(ctx, bagOf(input), ctx.read());
};
