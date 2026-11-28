import { withinFrame } from "../../../config/graph.js";
import type { BoardItem } from "../../types";
import type { Selection } from "./selectionModel";

/**
 * Design frames on the canvas: a frame holding a design is one object. What's
 * on it can't be picked out on its own; pressing
 * it picks up the frame, and the layers are edited in the frame editor.
 *
 * Only frames that have been designed (changed in the frame editor, which
 * marks them `config.designed`). Until then a frame is a plain group: nothing
 * clipped, everything on it free to pick up, wire and run.
 *
 * Membership is the board's usual rule (see withinFrame): an item dropped on
 * a design frame joins it, and stays in it until it is ejected. What sits
 * past the frame's edge is dimmed, not hidden (dimMaskFor).
 */

export interface Rect {
  height: number;
  width: number;
  x: number;
  y: number;
}

export interface FrameLock {
  /** The bounds the item is drawn within: every design frame it sits in. */
  clip: Rect;
  /** The outermost design frame it sits in: what a press picks up. */
  owner: string;
}

const isMarked = (frame: BoardItem): boolean =>
  (frame.config as { designed?: unknown } | null)?.designed === true;

/**
 * A frame designed before frames were marked: it holds type and something to
 * set it on (a shape or a picture), and no nodes, which only a workflow group
 * has. The mark is added the next time it's changed in the frame editor.
 */
const looksDesigned = (frame: BoardItem, items: BoardItem[]): boolean => {
  const kinds = new Set(withinFrame(frame, items).map((i) => i.kind));
  return (
    kinds.has("text") &&
    (kinds.has("drawing") || kinds.has("reference") || kinds.has("photo")) &&
    !kinds.has("op") &&
    !kinds.has("shader")
  );
};

/** A frame that has been designed in the frame editor. */
export const isDesignFrame = (
  frame: BoardItem,
  items: BoardItem[] = []
): boolean =>
  frame.kind === "frame" && (isMarked(frame) || looksDesigned(frame, items));

/** The board with this frame marked designed; the same list if it already is. */
export const markDesigned = (
  items: BoardItem[],
  frameId: string
): BoardItem[] =>
  items.some((i) => i.id === frameId && i.kind === "frame" && !isMarked(i))
    ? items.map((i) =>
        i.id === frameId
          ? { ...i, config: { ...(i.config ?? {}), designed: true } }
          : i
      )
    : items;

const intersect = (a: Rect, b: Rect): Rect => {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return {
    height: Math.max(0, Math.min(a.y + a.height, b.y + b.height) - y),
    width: Math.max(0, Math.min(a.x + a.width, b.x + b.width) - x),
    x,
    y,
  };
};

const area = (r: Rect): number => r.width * r.height;

/**
 * What a design is made of: the kinds the frame editor shows as layers
 * (creativeModel.ts layerKind), and frames nested in it.
 *
 * Anything else that lands on a design frame (a shader, a node, a comment)
 * is not part of the design. Locked, it could be picked up neither on the
 * board, where a press took the frame, nor in the frame editor, which never
 * lists it: stuck where it was dropped.
 */
const DESIGN_KINDS = new Set([
  "component",
  "drawing",
  "frame",
  "note",
  "photo",
  "reference",
  "text",
]);

/** Every design layer sitting in a design frame, with its owner and clip. */
export const frameLocks = (items: BoardItem[]): Map<string, FrameLock> => {
  const locks = new Map<string, FrameLock>();
  const frames = items.filter((item) => isDesignFrame(item, items));
  for (const frame of frames) {
    for (const item of withinFrame(frame, items)) {
      if (!DESIGN_KINDS.has(item.kind)) {
        continue;
      }
      // A frame is held only by a bigger one. Dragged over each other, two
      // frames can each have their centre in the other; held both ways, the
      // selection lifted from one to the other and back without end, and the
      // canvas froze (config/graph.ts containedBy keeps the same rule).
      if (item.kind === "frame" && area(item) >= area(frame)) {
        continue;
      }
      const was = locks.get(item.id);
      if (!was) {
        locks.set(item.id, { clip: frame, owner: frame.id });
        continue;
      }
      const owner = items.find((i) => i.id === was.owner);
      locks.set(item.id, {
        clip: intersect(was.clip, frame),
        owner: owner && area(owner) >= area(frame) ? was.owner : frame.id,
      });
    }
  }
  // A frame inside another design frame is content too, so its owner is
  // whatever owns the outer one: one press, one object, however deep.
  // Two frames stacked exactly on each other each contain the other, so the
  // walk remembers where it has been.
  const outermost = (id: string, seen = new Set<string>()): string => {
    const hop = locks.get(id);
    if (!hop || seen.has(id)) {
      return id;
    }
    seen.add(id);
    return outermost(hop.owner, seen);
  };
  for (const [id, lock] of locks) {
    const owner = outermost(lock.owner);
    if (owner !== lock.owner) {
      locks.set(id, { ...lock, owner });
    }
  }
  return locks;
};

/**
 * The selection with anything inside a design frame swapped for that frame.
 * Hands back the same set when nothing changed, so it can run in an effect.
 */
export const liftToFrames = (
  selection: Selection,
  locks: Map<string, FrameLock>
): Selection => {
  if (![...selection].some((id) => locks.has(id))) {
    return selection;
  }
  return new Set([...selection].map((id) => locks.get(id)?.owner ?? id));
};

/**
 * The frame's corners in the item's own box, which is turned about its
 * centre when the item is rotated, so the frame's edges stay put on screen.
 * Null when the item sits wholly inside the frame.
 */
const cornersIn = (item: BoardItem, clip: Rect): [number, number][] | null => {
  const inside =
    item.x >= clip.x &&
    item.y >= clip.y &&
    item.x + item.width <= clip.x + clip.width &&
    item.y + item.height <= clip.y + clip.height;
  if (inside && !item.rotation) {
    return null;
  }
  const angle = (-(item.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const cx = item.x + item.width / 2;
  const cy = item.y + item.height / 2;
  const corners = [
    [clip.x, clip.y],
    [clip.x + clip.width, clip.y],
    [clip.x + clip.width, clip.y + clip.height],
    [clip.x, clip.y + clip.height],
  ];
  const r = (n: number) => Math.round(n * 100) / 100;
  return corners.map(([px = 0, py = 0]) => {
    const dx = px - cx;
    const dy = py - cy;
    return [
      r(dx * cos - dy * sin + item.width / 2),
      r(dx * sin + dy * cos + item.height / 2),
    ];
  });
};

/** The clip as a CSS polygon in the item's own box. Null when none is needed. */
export const clipPathFor = (item: BoardItem, clip: Rect): string | null => {
  const corners = cornersIn(item, clip);
  return corners
    ? `polygon(${corners.map(([x, y]) => `${x}px ${y}px`).join(", ")})`
    : null;
};

/** How much of an item shows outside its frame: dim, never gone. */
export const OUTSIDE_OPACITY = 0.3;

/**
 * A CSS mask that keeps the part inside the frame whole and dims the rest,
 * so a layer moved past the edge is still there to see and to drag back.
 * Null when the item sits wholly inside the frame.
 */
export const dimMaskFor = (item: BoardItem, clip: Rect): string | null => {
  const corners = cornersIn(item, clip);
  if (!corners) {
    return null;
  }
  const points = corners.map(([x, y]) => `${x},${y}`).join(" ");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${item.width}" height="${item.height}"><rect width="100%" height="100%" fill="#fff" fill-opacity="${OUTSIDE_OPACITY}"/><polygon points="${points}" fill="#fff"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
};
