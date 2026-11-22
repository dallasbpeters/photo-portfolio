import type { TypefaceEntry } from "./brandKit.js";

/**
 * Font variables: a component's typeface tied to one of its kit's
 * typefaces, as a colour is tied to a palette entry (paletteBinding.ts).
 *
 * The element keeps `fontVar`, the typeface's id, beside `fontRef`, the
 * face it resolves to now. `fontRef` is the portable fallback, refreshed
 * from the kit wherever the palette is; changing the typeface in the kit
 * moves every component tied to it.
 */

export const TYPEFACE_ID = /^[a-z0-9-]{1,64}$/;

/** The CSS custom property a kit typeface is exported as. */
export const typefaceVar = (id: string) => `--kit-font-${id}`;

/** A font stack read through the kit's variable, the stack as fallback. */
export const typefaceToken = (id: string, stack: string) =>
  `var(${typefaceVar(id)}, ${stack})`;

/** Ids for every typeface: stored ones as they are, legacy ones derived. */
export function typefaceIds(entries: readonly TypefaceEntry[]): string[] {
  const used = new Set(entries.flatMap((e) => (e.id ? [e.id] : [])));
  return entries.map((entry) => {
    if (entry.id) {
      return entry.id;
    }
    let hash = 0;
    for (const c of JSON.stringify(["font", entry.role, entry.name])) {
      hash = (hash * 31 + c.charCodeAt(0)) % 4_294_967_291;
    }
    const base = `f${hash.toString(36)}`;
    let id = base;
    for (let n = 2; used.has(id); n += 1) {
      id = `${base}-${n}`;
    }
    used.add(id);
    return id;
  });
}

interface FontFields {
  fontFamily?: unknown;
  fontRef?: unknown;
  fontVar?: unknown;
}

/** Walks every object in `doc`, replacing the ones `edit` changes. */
function mapFontObjects<T>(
  doc: T,
  edit: (value: FontFields) => FontFields | null
): T {
  function walk(value: unknown): unknown {
    if (!value || typeof value !== "object") {
      return value;
    }
    if (Array.isArray(value)) {
      const next = value.map(walk);
      return next.some((v, i) => v !== value[i]) ? next : value;
    }
    let changed: Record<string, unknown> | undefined;
    for (const [key, item] of Object.entries(value)) {
      const next = walk(item);
      if (next !== item) {
        changed ??= { ...value };
        changed[key] = next;
      }
    }
    const self = (changed ?? value) as FontFields;
    return edit(self) ?? self;
  }
  return walk(doc) as T;
}

/** Points every tied typeface at the face its kit typeface has now. */
export function refreshTypefaceRefs<T>(
  doc: T,
  entries: readonly TypefaceEntry[] = []
): T {
  if (!entries.length) {
    return doc;
  }
  const ids = typefaceIds(entries);
  const refs = new Map(
    ids.flatMap((id, i) => {
      const ref = entries[i]?.ref;
      return ref ? [[id, ref] as const] : [];
    })
  );
  return mapFontObjects(doc, (value) => {
    const ref =
      typeof value.fontVar === "string" ? refs.get(value.fontVar) : undefined;
    return ref && (value.fontRef !== ref || value.fontFamily !== "brand")
      ? { ...value, fontFamily: "brand", fontRef: ref }
      : null;
  });
}

/**
 * A kit typeface changed face: everything tied to it follows, and anything
 * still set in its old face by name is tied to it from now on.
 */
export function retargetTypeface<T>(
  doc: T,
  id: string,
  oldRef: string | null,
  newRef: string
): T {
  return mapFontObjects(doc, (value) => {
    const tied = value.fontVar === id;
    const sameFace =
      value.fontVar === undefined &&
      value.fontFamily === "brand" &&
      oldRef !== null &&
      value.fontRef === oldRef;
    return tied || sameFace
      ? { ...value, fontFamily: "brand", fontRef: newRef, fontVar: id }
      : null;
  });
}
