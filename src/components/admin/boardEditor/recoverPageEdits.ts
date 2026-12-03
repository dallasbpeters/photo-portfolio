import type { Board, BoardItem, BoardSource, BoardWire } from "../../../types";

export interface Arrangement {
  items: BoardItem[];
  sources: BoardSource[];
  wires: BoardWire[];
}
export const arrangementOf = (board: Board): Arrangement => ({
  items: board.items ?? [],
  sources: board.sources ?? [],
  wires: board.wires ?? [],
});

const conflict = Symbol("competing edits");
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

function equal(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => equal(v, b[i]));
  }
  return (
    record(a) &&
    record(b) &&
    Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every((k) => Object.hasOwn(b, k) && equal(a[k], b[k]))
  );
}

function byId(rows: unknown[]) {
  const map = new Map<string, unknown>();
  for (const row of rows) {
    if (!record(row)) {
      return null;
    }
    const id = row.id ?? row.lid;
    if (typeof id !== "string" || map.has(id)) {
      return null;
    }
    map.set(id, row);
  }
  return map;
}

function mergeList(
  base: unknown[],
  local: unknown[],
  remote: unknown[]
): unknown {
  const a = byId(base),
    b = byId(local),
    c = byId(remote);
  if (!(a && b && c)) {
    return conflict;
  }
  const order = [...a.keys()],
    mine = [...b.keys()],
    other = [...c.keys()];
  let ids = other;
  if (equal(order, other)) {
    ids = mine;
  } else if (!(equal(order, mine) || equal(mine, other))) {
    return conflict;
  }
  const result = new Map<string, unknown>();
  // Check removed elements too, so a delete cannot discard the other writer's edit.
  for (const id of new Set([...order, ...mine, ...other])) {
    const row = merge(a.get(id), b.get(id), c.get(id));
    if (row === conflict) {
      return conflict;
    }
    result.set(id, row);
  }
  return ids.map((id) => result.get(id));
}

function merge(base: unknown, local: unknown, remote: unknown): unknown {
  if (equal(local, base) || equal(local, remote)) {
    return remote;
  }
  if (equal(remote, base)) {
    return local;
  }
  if (Array.isArray(base) && Array.isArray(local) && Array.isArray(remote)) {
    return mergeList(base, local, remote);
  }
  if (!(record(base) && record(local) && record(remote))) {
    return conflict;
  }
  const result: Record<string, unknown> = Object.create(null);
  for (const key of new Set([
    ...Object.keys(base),
    ...Object.keys(local),
    ...Object.keys(remote),
  ])) {
    const next = merge(base[key], local[key], remote[key]);
    if (next === conflict) {
      return conflict;
    }
    if (next !== undefined) {
      result[key] = next;
    }
  }
  return result;
}

/** Reapply local page edits on the latest board, only when the writers agree
 * on every field they both touched. Other board tools retain their own conflict handling. */
export function recoverPageEdits(
  base: Arrangement,
  local: Arrangement,
  remote: Arrangement
): Arrangement | null {
  if (
    !local.items.some(
      (item) =>
        item.config?.pageDesign &&
        !equal(
          base.items.find((i) => i.id === item.id)?.config?.pageDesign,
          item.config.pageDesign
        )
    )
  ) {
    return null;
  }
  const result = merge(base, local, remote);
  return result === conflict ? null : (result as Arrangement);
}
