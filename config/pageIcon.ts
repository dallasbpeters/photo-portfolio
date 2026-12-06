/**
 * A page's icon, as stored in its `icon` column: a plain icon name from the
 * curated set (what every page had), or, for any of the full pack's ~6,000
 * icons, its name with its drawing, as JSON. The drawing travels with the
 * page so a visitor's browser never loads the whole pack (863 KB) to draw
 * one icon in a page's heading.
 */

/** A Hugeicons drawing: each shape as [tag, attributes]. */
export type IconDrawing = [string, Record<string, string | number>][];

export interface PageIcon {
  name: string;
  svg: IconDrawing | null;
}

const NAME = /^[A-Za-z0-9]{1,80}$/;
const ATTR = /^[a-zA-Z][\w:-]{0,40}$/;
/** The shapes an icon draws with: nothing that runs or links. */
const SHAPES = new Set([
  "circle",
  "ellipse",
  "g",
  "line",
  "path",
  "polygon",
  "polyline",
  "rect",
]);
/** The most a stored drawing may be, so a page row stays small. */
const MAX_STORED = 6000;

const cleanDrawing = (raw: unknown): IconDrawing | null => {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 40) {
    return null;
  }
  const shapes: IconDrawing = [];
  for (const part of raw) {
    if (!Array.isArray(part)) {
      return null;
    }
    const [tag, attrs] = part as [unknown, unknown];
    if (
      typeof tag !== "string" ||
      !SHAPES.has(tag) ||
      !attrs ||
      typeof attrs !== "object"
    ) {
      return null;
    }
    const kept: Record<string, string | number> = {};
    for (const [key, value] of Object.entries(
      attrs as Record<string, unknown>
    )) {
      // Never an event handler or a link, whatever a stored value claims.
      if (
        !ATTR.test(key) ||
        key.toLowerCase().startsWith("on") ||
        key.toLowerCase().includes("href")
      ) {
        continue;
      }
      if (
        typeof value === "number" ||
        (typeof value === "string" && value.length <= 4000)
      ) {
        kept[key] = value;
      }
    }
    shapes.push([tag, kept]);
  }
  return shapes;
};

/** A stored icon read back: its name and drawing, or null for none. */
export const parsePageIcon = (value: unknown): PageIcon | null => {
  if (typeof value !== "string" || !value) {
    return null;
  }
  if (NAME.test(value)) {
    return { name: value, svg: null };
  }
  try {
    const raw = JSON.parse(value) as { name?: unknown; svg?: unknown };
    if (typeof raw.name !== "string" || !NAME.test(raw.name)) {
      return null;
    }
    return { name: raw.name, svg: cleanDrawing(raw.svg) };
  } catch {
    return null;
  }
};

/** What to store for a chosen icon: its name, with its drawing when it has one. */
export const storePageIcon = (
  name: string | null,
  svg?: unknown
): string | null => {
  if (!(name && NAME.test(name))) {
    return null;
  }
  const drawing = cleanDrawing(svg);
  if (!drawing) {
    return name;
  }
  const stored = JSON.stringify({ name, svg: drawing });
  return stored.length <= MAX_STORED ? stored : name;
};

/** A page icon sent to be saved, checked: a name, or a name and drawing. */
export const cleanPageIcon = (value: unknown): string | null => {
  const icon = parsePageIcon(value);
  return icon ? storePageIcon(icon.name, icon.svg) : null;
};
