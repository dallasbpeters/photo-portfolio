/**
 * Building Sanity patch mutations from two versions of a document: keyed
 * arrays item by item, and plain fields one by one. Used by the site page
 * sync (sanityPage.ts, sanityProps.ts).
 *
 * Shared by the browser and the server, so it uses no browser or Node globals.
 */

export type SanityMutation = Record<string, unknown>;

export const at = (key: string) => `[_key==${JSON.stringify(key)}]`;

export const patch = (
  id: string,
  op: Record<string, unknown>
): SanityMutation => ({
  patch: { id, ...op },
});

/** The changes, one keyed array at a time: removed, changed, added. */
export const keyedChanges = <T extends { _key: string }>(
  id: string,
  path: string,
  before: readonly T[],
  after: readonly T[],
  changed: (a: T, b: T, base: string) => SanityMutation[]
): SanityMutation[] => {
  const old = new Map(before.map((item) => [item._key, item]));
  const now = new Set(after.map((item) => item._key));
  const out: SanityMutation[] = [];
  for (const item of before) {
    if (!now.has(item._key)) {
      out.push(patch(id, { unset: [`${path}${at(item._key)}`] }));
    }
  }
  const added: T[] = [];
  for (const item of after) {
    const was = old.get(item._key);
    if (was) {
      out.push(...changed(was, item, `${path}${at(item._key)}`));
    } else {
      added.push(item);
    }
  }
  if (added.length) {
    out.push(
      patch(id, { setIfMissing: { [path]: [] } }),
      patch(id, { insert: { after: `${path}[-1]`, items: added } })
    );
  }
  return out;
};

/** Fields set to their new value, or unset when they have none. */
export const fieldChanges = (
  id: string,
  base: string,
  before: object,
  after: object,
  fields: readonly string[]
): SanityMutation[] => {
  const was = before as Record<string, unknown>;
  const now = after as Record<string, unknown>;
  const set: Record<string, unknown> = {};
  const unset: string[] = [];
  for (const field of fields) {
    if (JSON.stringify(was[field]) === JSON.stringify(now[field])) {
      continue;
    }
    // The document's own fields have no base path.
    const path = base ? `${base}.${field}` : field;
    if (now[field] === undefined) {
      unset.push(path);
    } else {
      set[path] = now[field];
    }
  }
  return [
    ...(Object.keys(set).length ? [patch(id, { set })] : []),
    ...(unset.length ? [patch(id, { unset })] : []),
  ];
};
