/**
 * The magic eraser's brush marks.
 *
 * Kept in unit space, 0–1 across the picture, so a mark drawn on the small
 * preview lines up with the full-size picture the mask is made for.
 */

export interface ErasePoint {
  x: number;
  y: number;
}

export interface EraseStroke {
  points: ErasePoint[];
  /** A fraction of the picture's width. */
  width: number;
}

/** Brush sizes, as a percent of the picture's width. */
export const BRUSH_MIN = 1;
export const BRUSH_MAX = 20;
export const BRUSH_DEFAULT = 5;

export interface Rect {
  height: number;
  width: number;
  x: number;
  y: number;
}

/** Draws the marks into `rect` of a 2D context, in one colour. */
export const drawStrokes = (
  ctx: CanvasRenderingContext2D,
  strokes: EraseStroke[],
  rect: Rect,
  color: string
): void => {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const stroke of strokes) {
    const [first, ...rest] = stroke.points;
    if (!first) {
      continue;
    }
    const size = stroke.width * rect.width;
    const at = (p: ErasePoint) =>
      [rect.x + p.x * rect.width, rect.y + p.y * rect.height] as const;
    if (rest.length === 0) {
      // A tap: a dot the size of the brush.
      const [x, y] = at(first);
      ctx.beginPath();
      ctx.arc(x, y, size / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.lineWidth = size;
    ctx.beginPath();
    ctx.moveTo(...at(first));
    for (const p of rest) {
      ctx.lineTo(...at(p));
    }
    ctx.stroke();
  }
};

/**
 * The mask the eraser reads: the picture's own size, black, with the marks in
 * white. White is what gets removed.
 */
export const maskCanvas = (
  strokes: EraseStroke[],
  width: number,
  height: number
): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not draw the mask");
  }
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, width, height);
  drawStrokes(ctx, strokes, { height, width, x: 0, y: 0 }, "#ffffff");
  return canvas;
};

export const maskBlob = (
  strokes: EraseStroke[],
  width: number,
  height: number
): Promise<Blob> =>
  new Promise((resolve, reject) => {
    maskCanvas(strokes, width, height).toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("No mask"))),
      "image/png"
    );
  });
