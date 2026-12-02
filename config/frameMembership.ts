/**
 * Which frame an item belongs to.
 *
 * Stored on the item, as `config.frame`: the id of the frame that holds it.
 * Once an item is in a frame it stays in it wherever it is dragged, outside
 * the frame's edges included, until it is ejected. Membership by position
 * alone let an item fall out of a design the moment its centre crossed an
 * edge, which is not how a layer behaves anywhere else.
 *
 * - A frame id: held by that frame, wherever the item sits.
 * - `""`: ejected. Held by nothing, even while it sits on a frame.
 * - Absent (every item made before this): the old rule, by position. The
 *   smallest frame its centre is inside holds it. The first drag stores it.
 */

export interface MemberBox {
  config?: unknown;
  height: number;
  id: string;
  kind: string;
  width: number;
  x: number;
  y: number;
}

/** What an ejected item stores: held by no frame. */
export const NO_FRAME = "";

/** The membership the item stores, or undefined when it stores none. */
export const storedFrame = (item: { config?: unknown }): string | undefined => {
  const value = (item.config as { frame?: unknown } | null | undefined)?.frame;
  return typeof value === "string" ? value : undefined;
};

const area = (box: MemberBox) => box.width * box.height;

export const centredIn = (item: MemberBox, box: MemberBox): boolean => {
  const cx = item.x + item.width / 2;
  const cy = item.y + item.height / 2;
  return (
    cx >= box.x &&
    cx <= box.x + box.width &&
    cy >= box.y &&
    cy <= box.y + box.height
  );
};

/**
 * The frame the item's position puts it in: the smallest frame its centre is
 * inside. A frame sits only in a bigger one, so two frames on the same spot
 * never hold each other.
 */
export const frameUnder = <T extends MemberBox>(
  item: MemberBox,
  frames: readonly T[]
): T | null => {
  let best: T | null = null;
  for (const frame of frames) {
    if (frame.id === item.id || !centredIn(item, frame)) {
      continue;
    }
    if (item.kind === "frame" && area(frame) <= area(item)) {
      continue;
    }
    if (!best || area(frame) < area(best)) {
      best = frame;
    }
  }
  return best;
};

const cache = new WeakMap<readonly MemberBox[], Map<string, string | null>>();

/** The frame directly holding each item, by id: null when none does. */
export const holders = (
  items: readonly MemberBox[]
): Map<string, string | null> => {
  const cached = cache.get(items);
  if (cached) {
    return cached;
  }
  const frames = items.filter((item) => item.kind === "frame");
  const frameIds = new Set(frames.map((frame) => frame.id));
  const out = new Map<string, string | null>();
  for (const item of items) {
    const stored = storedFrame(item);
    if (stored === NO_FRAME) {
      out.set(item.id, null);
    } else if (stored && stored !== item.id && frameIds.has(stored)) {
      out.set(item.id, stored);
    } else {
      // None stored, or its frame is gone: by position.
      out.set(item.id, frameUnder(item, frames)?.id ?? null);
    }
  }
  cache.set(items, out);
  return out;
};

const byIdCache = new WeakMap<readonly MemberBox[], Map<string, MemberBox>>();

const byIdOf = (items: readonly MemberBox[]): Map<string, MemberBox> => {
  let map = byIdCache.get(items);
  if (!map) {
    map = new Map(items.map((item) => [item.id, item]));
    byIdCache.set(items, map);
  }
  return map;
};

/** The frame the item stores, when that frame is on the board. */
const storedHolder = (
  item: MemberBox,
  byId: Map<string, MemberBox>
): MemberBox | null => {
  const stored = storedFrame(item);
  const frame = stored ? byId.get(stored) : undefined;
  return frame?.kind === "frame" && frame.id !== item.id ? frame : null;
};

/**
 * Whether the frame holds the item itself, not through a frame inside it.
 * An item that stores nothing goes by position: centred in the frame and in
 * no smaller frame on it. Two frames the same size on one spot both hold
 * it, so neither opens blank in the frame editor.
 */
export const directlyHeld = (
  item: MemberBox,
  frame: MemberBox,
  items: readonly MemberBox[]
): boolean => {
  if (item.id === frame.id || storedFrame(item) === NO_FRAME) {
    return false;
  }
  const stored = storedHolder(item, byIdOf(items));
  if (stored) {
    return stored.id === frame.id;
  }
  if (!centredIn(item, frame)) {
    return false;
  }
  const size = area(frame);
  return !items.some(
    (inner) =>
      inner.kind === "frame" &&
      inner.id !== frame.id &&
      inner.id !== item.id &&
      area(inner) < size &&
      centredIn(inner, frame) &&
      centredIn(item, inner)
  );
};

/**
 * Whether the frame holds the item at all: itself, or through a frame inside
 * it. What moves when the frame is dragged.
 */
export const heldWithin = (
  item: MemberBox,
  frame: MemberBox,
  items: readonly MemberBox[],
  seen: Set<string> = new Set()
): boolean => {
  if (item.id === frame.id || seen.has(item.id)) {
    return false;
  }
  // Stored memberships could loop (A in B, B in A): the walk stops there.
  seen.add(item.id);
  if (storedFrame(item) === NO_FRAME) {
    return false;
  }
  const byId = byIdOf(items);
  const stored = storedHolder(item, byId);
  if (stored) {
    return stored.id === frame.id || heldWithin(stored, frame, items, seen);
  }
  if (centredIn(item, frame)) {
    return true;
  }
  // On a frame that is itself held, wherever that frame sits.
  // holders() has already found it, once for the whole board state.
  const underId = holders(items).get(item.id);
  const under = underId ? byId.get(underId) : undefined;
  return under ? heldWithin(under, frame, items, seen) : false;
};

/** The items with the frame among them, so a frame passed alone still counts. */
export const withFrame = <T extends MemberBox>(
  frame: MemberBox,
  items: readonly T[]
): readonly MemberBox[] =>
  items.some((item) => item.id === frame.id) ? items : [...items, frame];

/**
 * After a drag: each moved item keeps the frame it had, and stores it, so it
 * stays in that frame from now on. An item in no frame joins the one it was
 * dropped in. `before` is the board as it was when the drag began. Hands back
 * the same list when nothing needs storing.
 */
export const settleMembership = <T extends MemberBox>(
  items: T[],
  before: readonly T[],
  movedIds: readonly string[]
): T[] => {
  const frames = items.filter((item) => item.kind === "frame");
  const ids = new Set(frames.map((frame) => frame.id));
  const was = holders(before);
  const change = new Map<string, string>();
  for (const id of movedIds) {
    const item = items.find((i) => i.id === id);
    if (!item) {
      continue;
    }
    const stored = storedFrame(item);
    if (stored && ids.has(stored)) {
      continue;
    }
    // Held before the drag (by position, never stored): it stays held.
    const old = stored === undefined ? was.get(id) : null;
    const next =
      old && ids.has(old) ? old : (frameUnder(item, frames)?.id ?? null);
    if (next) {
      change.set(id, next);
    } else if (stored !== undefined && stored !== NO_FRAME) {
      // Its frame is gone: free.
      change.set(id, NO_FRAME);
    }
  }
  if (change.size === 0) {
    return items;
  }
  return items.map((item) => {
    const frame = change.get(item.id);
    return frame === undefined
      ? item
      : { ...item, config: { ...(item.config as object | null), frame } };
  });
};

/** The items taken out of whatever frame holds them. */
export const eject = <T extends MemberBox>(
  items: T[],
  ids: ReadonlySet<string>
): T[] =>
  items.map((item) =>
    ids.has(item.id)
      ? {
          ...item,
          config: { ...(item.config as object | null), frame: NO_FRAME },
        }
      : item
  );

/**
 * After a change in the frame editor: the frame's layers, and anything the
 * change added, store that the frame holds them. A layer moved past the
 * frame's edge while it is being designed stays in the design.
 */
export const holdLayers = <T extends MemberBox>(
  before: readonly T[],
  next: T[],
  frameId: string
): T[] => {
  const frame = before.find((item) => item.id === frameId);
  const was = new Map(before.map((item) => [item.id, item]));
  // Held by the frame before the change. Something new joins it only when it
  // is placed on it: "Make every size" adds frames beside it, each with its
  // own copies inside, and claiming those emptied every new size.
  const wasHeld = (item: T) => {
    if (!frame) {
      return false;
    }
    const old = was.get(item.id);
    return old
      ? directlyHeld(old, frame, before)
      : directlyHeld(item, frame, next);
  };
  // Only what stores nothing yet: an ejected layer ("") stays out.
  const keep = (item: T) =>
    item.id !== frameId && storedFrame(item) === undefined && wasHeld(item);
  if (!next.some(keep)) {
    return next;
  }
  return next.map((item) =>
    keep(item)
      ? {
          ...item,
          config: { ...(item.config as object | null), frame: frameId },
        }
      : item
  );
};

/**
 * Copies told which frame holds them: a copy that stored the frame it was
 * copied from now stores that frame's copy (by `idMap`, old id to new). A
 * copy whose frame wasn't copied stores none, and goes by where it lands.
 * Without this a duplicated frame's contents stayed the original's, and the
 * copy came out empty.
 */
export const rehome = <T extends { config?: unknown }>(
  copies: T[],
  idMap: ReadonlyMap<string, string>
): T[] =>
  copies.map((copy) => {
    const stored = storedFrame(copy);
    if (stored === undefined || stored === NO_FRAME) {
      return copy;
    }
    const { frame: _old, ...rest } = copy.config as Record<string, unknown>;
    const moved = idMap.get(stored);
    return { ...copy, config: moved ? { ...rest, frame: moved } : rest };
  });
