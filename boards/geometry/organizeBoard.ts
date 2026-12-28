import { CANVAS_WIDTH } from "../../config/canvas";
import { frameName } from "../../config/frameInventory";
import { holders, storedFrame } from "../../config/frameMembership";
import type { BoardItem } from "../../types";

/**
 * Tidies a whole board: frames of one kind in a row, rows one under another,
 * loose items in a last row. Each frame takes what it holds with it.
 *
 * Kinds come from the frame's name with its number and size taken off, so
 * "Poster 3" and "Poster 7" share a row, and "Business card · 85 × 55" sits
 * with the other cards. A row wraps before the edge of the canvas.
 */

/** Space between frames in a row. */
export const ORGANIZE_GAP = 120;
/** Space between rows: room for a row's names to read as its own. */
export const ORGANIZE_ROW_GAP = 320;

const TRAILING = /[\s\-_·,.#(]*(\d+(\s*[×x]\s*\d+)?\s*(mm|in|px)?\)?\s*)+$/i;

/** The kind of a frame, from its name: "Poster 3" → "poster". */
export const frameKind = (frame: BoardItem): string => {
  const name = frame.body?.trim()
    ? frameName(frame).replace(TRAILING, "").trim().toLowerCase()
    : "";
  return name || `${Math.round(frame.width)}x${Math.round(frame.height)}`;
};

interface Shelf {
  height: number;
  /** The top-level things on the shelf, left to right. */
  things: BoardItem[];
}

const top = (items: readonly BoardItem[]) => {
  const held = holders(items);
  return items.filter((item) => !held.get(item.id));
};

/** The things in rows no wider than the canvas allows. */
const shelvesOf = (rows: BoardItem[][], maxWidth: number): Shelf[] =>
  rows.flatMap((row) => {
    const out: Shelf[] = [];
    let now: Shelf = { height: 0, things: [] };
    let width = 0;
    for (const thing of row) {
      if (now.things.length > 0 && width + thing.width > maxWidth) {
        out.push(now);
        now = { height: 0, things: [] };
        width = 0;
      }
      now.things.push(thing);
      now.height = Math.max(now.height, thing.height);
      width += thing.width + ORGANIZE_GAP;
    }
    if (now.things.length > 0) {
      out.push(now);
    }
    return out;
  });

/**
 * Where everything goes. Hands back the same list when the board has
 * nothing to tidy.
 */
export const organizeBoard = (items: BoardItem[]): BoardItem[] => {
  const tops = top(items);
  if (tops.length < 2) {
    return items;
  }
  const byRead = [...tops].sort((a, b) => a.y - b.y || a.x - b.x);
  const origin = {
    x: Math.min(...tops.map((t) => t.x)),
    y: Math.min(...tops.map((t) => t.y)),
  };
  const groups = new Map<string, BoardItem[]>();
  const loose: BoardItem[] = [];
  for (const thing of byRead) {
    if (thing.kind !== "frame") {
      loose.push(thing);
      continue;
    }
    const kind = frameKind(thing);
    groups.set(kind, [...(groups.get(kind) ?? []), thing]);
  }
  const rows = [
    ...[...groups.values()].map((row) =>
      [...row].sort((a, b) =>
        frameName(a).localeCompare(frameName(b), undefined, { numeric: true })
      )
    ),
    ...(loose.length ? [loose] : []),
  ];
  const maxWidth = Math.max(CANVAS_WIDTH - origin.x - ORGANIZE_GAP, 2000);
  const moves = new Map<string, { dx: number; dy: number }>();
  let { y } = origin;
  for (const shelf of shelvesOf(rows, maxWidth)) {
    let { x } = origin;
    for (const thing of shelf.things) {
      moves.set(thing.id, { dx: x - thing.x, dy: y - thing.y });
      x += thing.width + ORGANIZE_GAP;
    }
    y += shelf.height + ORGANIZE_ROW_GAP;
  }
  // What each frame holds moves with it. Membership is stored first, so a
  // layer held only by where it sat stays in its frame wherever that lands.
  const held = holders(items);
  const ownerOf = (id: string): string | null => {
    let at: string | null = id;
    const seen = new Set<string>();
    while (at && !moves.has(at) && !seen.has(at)) {
      seen.add(at);
      at = held.get(at) ?? null;
    }
    return at && moves.has(at) ? at : null;
  };
  let changed = false;
  const next = items.map((item) => {
    const owner = ownerOf(item.id);
    const move = owner ? moves.get(owner) : undefined;
    const holder = held.get(item.id);
    const store = holder && storedFrame(item) === undefined;
    if (!((move && (move.dx || move.dy)) || store)) {
      return item;
    }
    changed = true;
    return {
      ...item,
      ...(move ? { x: item.x + move.dx, y: item.y + move.dy } : {}),
      ...(store ? { config: { ...(item.config ?? {}), frame: holder } } : {}),
    };
  });
  return changed ? next : items;
};
