/**
 * The Style section's dress for a layout's photographs (corners, a border),
 * held for the length of one drawing so every photo() in it is dressed alike
 * without each layout passing it along.
 */

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * How a layout's photographs are dressed, from its Style settings: corners
 * as a share of the picture's short side (null keeps the layout's own), and
 * a border laid inside the edge. Logos (fitted whole) are left as drawn.
 */
export interface PictureStyle {
  border: number;
  borderColor: string;
  corners: number | null;
}

let pictureStyle: PictureStyle | null = null;

/** Draws with photographs dressed so; the style is the drawing's alone. */
export const withPictureStyle = <T>(
  style: PictureStyle | null,
  draw: () => T
): T => {
  const was = pictureStyle;
  pictureStyle = style;
  try {
    return draw();
  } finally {
    pictureStyle = was;
  }
};

/**
 * The Style section's corners, when they are set, for a photo drawn now:
 * a round photo takes them too, so 50% keeps it round and less squares it.
 */
export const pickedCorners = (fit: "contain" | "cover"): number | null =>
  fit === "cover" ? (pictureStyle?.corners ?? null) : null;

const edgeOf = (
  box: { h: number; w: number; x: number; y: number },
  shape: "circle" | "rect",
  radius: number,
  border: number,
  color: string
): string => {
  const half = border / 2;
  if (shape === "circle") {
    return `<circle cx="${r1(box.x + box.w / 2)}" cy="${r1(box.y + box.h / 2)}" r="${r1(box.w / 2 - half)}" fill="none" stroke="${color}" stroke-width="${r1(border)}"/>`;
  }
  const r = Math.max(0, radius - half);
  return `<rect x="${r1(box.x + half)}" y="${r1(box.y + half)}" width="${r1(box.w - border)}" height="${r1(box.h - border)}" rx="${r1(r)}" fill="none" stroke="${color}" stroke-width="${r1(border)}"/>`;
};

/**
 * How one photograph is dressed now: what the frame needs to know (its
 * corners, border and border color) and the border drawn over it.
 */
export const dressOf = (
  box: { h: number; w: number; x: number; y: number },
  shape: "circle" | "rect",
  radius: number,
  fit: "contain" | "cover",
  empty: string
): {
  edge: string;
  marks: { border?: number; borderColor?: string; radius: number };
} => {
  const style = fit === "cover" ? pictureStyle : null;
  const short = Math.min(box.w, box.h);
  const own = style?.corners;
  const corners =
    shape === "rect" && typeof own === "number" ? short * own : radius;
  const border = Math.min(style?.border ?? 0, short / 2);
  if (!(style && border > 0)) {
    return { edge: "", marks: { radius: corners } };
  }
  const borderColor = style.borderColor || empty;
  return {
    edge: edgeOf(box, shape, corners, border, borderColor),
    marks: { border, borderColor, radius: corners },
  };
};
