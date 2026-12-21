/**
 * A layer's border and padding (src/boards/creative/layerBox.ts), as it is
 * stored on the item's config under `box`. Shared by the board save, which
 * keeps it for every kind, and the client, which draws it.
 */

export interface ItemBox {
  /** Border color: a hex, or a brand color token. */
  color: string;
  /** Padding inside the border, in canvas units. */
  padding: number;
  /** Border thickness, in canvas units; 0 is none. */
  width: number;
}

const MAX_BORDER = 400;
const MAX_PADDING = 2000;
const MAX_COLOR = 120;

const clamp = (value: unknown, max: number): number => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0;
};

/** A stored box, checked; null when it has no border and no padding. */
export const cleanItemBox = (raw: unknown): ItemBox | null => {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const o = raw as Record<string, unknown>;
  const box = {
    color:
      typeof o.color === "string" && o.color.trim()
        ? o.color.trim().slice(0, MAX_COLOR)
        : "#000000",
    padding: clamp(o.padding, MAX_PADDING),
    width: clamp(o.width, MAX_BORDER),
  };
  return box.width > 0 || box.padding > 0 ? box : null;
};
