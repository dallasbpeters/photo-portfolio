/**
 * Reads the logo the film is given, whichever one that is: where its ink is,
 * and which part of it is the brackets, found by their colour. The marks build
 * that exact shape before the logo takes over, so a new logo needs no new code.
 */
export interface LogoShape {
  /** The ink, in px of the picture it was read from. */
  box: { x: number; y: number; w: number; h: number };
  color: string;
  /** The brackets as small rectangles, at most `max` of them. */
  pieces: [number, number, number, number][];
}

/** The bracket colours the kit uses, in the order to look for them. */
const BRACKET_COLORS = ["#00ab8c", "#0c42de", "#0d23bd"];
const rgb = (h: string) =>
  [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16));

/** An SVG only draws at a known size if it says one: take it from the viewBox. */
export const sizedSvg = (svg: string, width: number) => {
  const box = svg.match(
    /viewBox\s*=\s*["']\s*([-\d.eE]+)[\s,]+([-\d.eE]+)[\s,]+([-\d.eE]+)[\s,]+([-\d.eE]+)/
  );
  const tag = svg.match(/<svg\b[^>]*>/)?.[0];
  if (!tag) {
    throw new Error("That logo isn't an SVG.");
  }
  const num = (k: string) =>
    Number.parseFloat(
      tag.match(new RegExp(`\\s${k}\\s*=\\s*["']([\\d.]+)`))?.[1] ?? ""
    );
  const w = box ? Number.parseFloat(box[3]) : num("width"),
    h = box ? Number.parseFloat(box[4]) : num("height");
  if (!(w > 0 && h > 0)) {
    throw new Error("That logo has no viewBox or size.");
  }
  const height = Math.round((width * h) / w);
  let open = tag.replace(
    /\s(width|height|preserveAspectRatio)\s*=\s*("[^"]*"|'[^']*')/g,
    ""
  );
  if (!box) {
    open = open.replace("<svg", `<svg viewBox="0 0 ${w} ${h}"`);
  }
  if (!/\sxmlns\s*=/.test(open)) {
    open = open.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return {
    height,
    svg: svg
      .slice(svg.indexOf(tag))
      .replace(
        tag,
        open.replace("<svg", `<svg width="${width}" height="${height}"`)
      ),
    width,
  };
};

export function readLogo(
  px: Uint8ClampedArray,
  W: number,
  H: number,
  max = 625
): LogoShape {
  let x0 = W,
    y0 = H,
    x1 = -1,
    y1 = -1,
    ink = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (px[(y * W + x) * 4 + 3] > 40) {
        ink++;
        if (x < x0) {
          x0 = x;
        }
        if (x > x1) {
          x1 = x;
        }
        if (y < y0) {
          y0 = y;
        }
        if (y > y1) {
          y1 = y;
        }
      }
    }
  }
  if (!ink) {
    throw new Error("The logo came out empty.");
  }
  const box = { h: y1 - y0 + 1, w: x1 - x0 + 1, x: x0, y: y0 };
  for (const color of BRACKET_COLORS) {
    const c = rgb(color);
    const is = (x: number, y: number) => {
      const i = (y * W + x) * 4;
      return (
        px[i + 3] > 128 &&
        Math.abs(px[i] - c[0]) +
          Math.abs(px[i + 1] - c[1]) +
          Math.abs(px[i + 2] - c[2]) <
          48
      );
    };
    let n = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (is(x, y)) {
          n++;
        }
      }
    }
    if (n < ink * 0.02) {
      continue;
    }
    // bands of rows, each run cut into short pieces: the thinnest bands that still fit in `max`
    const cut = (b: number) => {
      const r: [number, number, number, number][] = [];
      for (let y = y0; y <= y1; y += b) {
        const h = Math.min(b, y1 + 1 - y),
          m = Math.min(y1, Math.floor(y + h / 2));
        for (let x = x0; x <= x1; x++) {
          if (is(x, m)) {
            const s = x;
            while (x <= x1 && is(x, m)) {
              x++;
            }
            const w = x - s,
              k = Math.max(1, Math.round(w / (b * 2.2)));
            if (w > 1) {
              for (let i = 0; i < k; i++) {
                r.push([s + (w * i) / k, y, w / k, h]);
              }
            }
          }
        }
      }
      return r;
    };
    let b = 2,
      pieces = cut(b);
    while (pieces.length > max) {
      pieces = cut(++b);
    }
    return { box, color, pieces };
  }
  throw new Error(
    "Couldn't find the brackets in that logo: none of its ink is mint or blue."
  );
}
