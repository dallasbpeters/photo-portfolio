import { containedBy } from "../../../config/graph";
import { NODE_TYPES } from "../../../config/nodeTypes";
import type { BoardItem, BoardWire } from "../../types";
import { outputImagesOf } from "../itemOutput";

/**
 * The board as the agent reads it (read_board): short enough to send every
 * few steps, complete enough to act on without guessing.
 */

const MAX_TEXT = 160;
/** The gap between existing work and where new work goes. */
export const AGENT_GAP = 80;

const round = (n: number) => Math.round(n);

const clip = (text: string | null): string | undefined => {
  const t = text?.trim();
  if (!t) {
    return;
  }
  return t.length > MAX_TEXT ? `${t.slice(0, MAX_TEXT)}…` : t;
};

/** Where new work goes: to the right of everything, level with its top. */
export const emptySpot = (items: BoardItem[]): { x: number; y: number } => {
  if (items.length === 0) {
    return { x: 0, y: 0 };
  }
  const right = Math.max(...items.map((i) => i.x + i.width));
  const top = Math.min(...items.map((i) => i.y));
  return { x: round(right + AGENT_GAP * 2), y: round(top) };
};

/** Which frame each item sits in: the smallest one holding its centre. */
const framesOf = (items: BoardItem[]): Map<string, string> => {
  const frames = items
    .filter((i) => i.kind === "frame")
    .sort((a, b) => a.width * a.height - b.width * b.height);
  const owner = new Map<string, string>();
  for (const frame of frames) {
    for (const inside of containedBy(frame, items)) {
      if (!owner.has(inside.id)) {
        owner.set(inside.id, frame.id);
      }
    }
  }
  return owner;
};

const nodeCatalogue = () =>
  Object.values(NODE_TYPES).map((t) => ({
    id: t.id,
    inputs: t.inputs.map((p) => `${p.key}:${p.type}`),
    label: t.label,
    outputs: t.outputs.map((p) => `${p.key}:${p.type}`),
    runnable: t.capability !== undefined,
    settings: t.settings.map((s) => `${s.key}:${s.kind}`),
  }));

export const boardSummary = (
  graph: { items: BoardItem[]; wires: BoardWire[] },
  context: {
    brand: { colours: string[]; name: string } | null;
    selected: string[];
  }
) => {
  const owner = framesOf(graph.items);
  return {
    brand: context.brand,
    emptyAt: emptySpot(graph.items),
    items: graph.items.map((item) => {
      const pictures = outputImagesOf(item, graph);
      return {
        h: round(item.height),
        id: item.id,
        inFrame: owner.get(item.id),
        kind: item.kind,
        ...(item.nodeType ? { nodeType: item.nodeType } : {}),
        ...(item.runState && item.runState !== "idle"
          ? { runState: item.runState }
          : {}),
        ...(item.runError ? { runError: item.runError } : {}),
        ...(pictures.length > 0 ? { picture: pictures[0] } : {}),
        ...(pictures.length > 1 ? { pictureCount: pictures.length } : {}),
        text: clip(item.body),
        w: round(item.width),
        x: round(item.x),
        y: round(item.y),
      };
    }),
    nodeTypes: nodeCatalogue(),
    selected: context.selected,
    wires: graph.wires.map((w) => ({
      from: `${w.sourceItemId}.${w.sourcePort}`,
      to: `${w.targetItemId}.${w.targetPort}`,
    })),
  };
};
