/**
 * Drawings kept in a brand kit: the brand's card drawings, made and tweaked
 * in the Studio's Brand Drawings tool and saved by name. A saved drawing is
 * its recipe (the tool's settings and the size it was made at), not a file:
 * the guide, the kit's SVG pickers and DESIGN.md draw it from the recipe, so
 * it always comes out as the tool draws it, and a dense pattern costs the
 * kit a few hundred characters rather than a large SVG.
 */

export interface KitDrawing {
  /** Which of the tool's drawings it is, such as "flow" or "dots". */
  drawing: string;
  id: string;
  name: string;
  size: { h: number; w: number };
  /** The Brand Drawings tool's settings, colors written out. */
  values: Record<string, boolean | number | string>;
}

export const MAX_KIT_DRAWINGS = 48;
const MAX_NAME = 80;
/** A recipe as JSON: settings and colors, never pictures. */
const MAX_VALUES_CHARS = 6000;
const MAX_SIDE = 8000;
const ID = /^[\w-]{1,40}$/;
const KEY = /^[A-Za-z][\w]{0,39}$/;
const DRAWING = /^[a-z]{1,20}$/;
const MAX_TEXT = 200;

const plainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const cleanValues = (
  value: unknown
): Record<string, boolean | number | string> | null => {
  if (!plainObject(value)) {
    return null;
  }
  const out: Record<string, boolean | number | string> = {};
  for (const [key, v] of Object.entries(value)) {
    if (!KEY.test(key)) {
      continue;
    }
    if (
      typeof v === "boolean" ||
      (typeof v === "number" && Number.isFinite(v))
    ) {
      out[key] = v;
    } else if (typeof v === "string" && v.length <= MAX_TEXT) {
      out[key] = v;
    }
  }
  return JSON.stringify(out).length <= MAX_VALUES_CHARS ? out : null;
};

const side = (value: unknown): number | null => {
  const n = typeof value === "number" ? Math.round(value) : Number.NaN;
  return n >= 1 && n <= MAX_SIDE ? n : null;
};

/** One saved drawing, or null when it lacks a name, id, drawing or size. */
export const cleanKitDrawing = (value: unknown): KitDrawing | null => {
  if (!plainObject(value)) {
    return null;
  }
  const name = typeof value.name === "string" ? value.name.trim() : "";
  const id = typeof value.id === "string" ? value.id.trim() : "";
  const drawing = typeof value.drawing === "string" ? value.drawing : "";
  const values = cleanValues(value.values);
  const size = plainObject(value.size) ? value.size : {};
  const w = side(size.w);
  const h = side(size.h);
  if (!(name && ID.test(id) && DRAWING.test(drawing) && values && w && h)) {
    return null;
  }
  return { drawing, id, name: name.slice(0, MAX_NAME), size: { h, w }, values };
};

export const cleanKitDrawings = (value: unknown): KitDrawing[] =>
  (Array.isArray(value) ? value : [])
    .map(cleanKitDrawing)
    .filter((drawing): drawing is KitDrawing => drawing !== null)
    .slice(0, MAX_KIT_DRAWINGS);
