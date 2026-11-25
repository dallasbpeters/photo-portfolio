import { type BaseFont, richLines } from "./richCanvas";

/**
 * Rich text drawn into the PNG and PDF exports, line by line, in each run's
 * own face, aligned as the layer is (exportPng.ts drawText's rich branch).
 */

export interface RichDraw {
  base: BaseFont;
  /** From a line's top to its baseline. */
  baseline: number;
  body: string;
  fill: string;
  inner: number;
  lineHeight: number;
  outline: { color: string; width: number } | null;
  pad: number;
  padTop: number;
  textAlign: string;
  transform?: (s: string) => string;
  w: number;
}

const startOf = (d: RichDraw, width: number, indent: number): number => {
  const full = width + indent;
  if (d.textAlign === "center") {
    return (d.w - full) / 2 + indent;
  }
  if (d.textAlign === "right" || d.textAlign === "end") {
    return d.w - d.pad - full + indent;
  }
  return d.pad + indent;
};

export const drawRich = (ctx: CanvasRenderingContext2D, d: RichDraw) => {
  ctx.textAlign = "left";
  const lines = richLines(ctx, d.body, d.inner, d.base, d.transform);
  lines.forEach((line, i) => {
    const y = d.padTop + i * d.lineHeight + d.baseline;
    const x0 = startOf(d, line.width, line.indent);
    const pieces = line.marker
      ? [
          {
            font: `${d.base.style} ${d.base.weight} ${d.base.size}px ${d.base.family}`,
            text: line.marker,
            x: -line.indent,
          },
          ...line.segments,
        ]
      : line.segments;
    for (const piece of pieces) {
      ctx.font = piece.font;
      if (d.outline) {
        // Under the fill, as paint-order draws it on the page.
        ctx.lineJoin = "round";
        ctx.lineWidth = d.outline.width;
        ctx.strokeStyle = d.outline.color;
        ctx.strokeText(piece.text, x0 + piece.x, y);
      }
      ctx.fillStyle = d.fill;
      ctx.fillText(piece.text, x0 + piece.x, y);
    }
  });
};
