// What the 3D scenes share: timing, the frame each one is drawn in, and the small icons on the chips.
import * as K from "./kit.mjs";
const bez = (x1, y1, x2, y2) => (x) => {
  let t = x;
  for (let i = 0; i < 8; i++) {
    const u = 1 - t,
      e = 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t - x,
      d = 3 * u * u * x1 + 6 * u * t * (x2 - x1) + 3 * t * t * (1 - x2);
    if (Math.abs(d) < 1e-6) break;
    t -= e / d;
  }
  t = Math.min(1, Math.max(0, t));
  const u = 1 - t;
  return 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t;
};
export const slide = bez(0.6, 0, 0.12, 1),
  settle = bez(0.22, 0.8, 0.24, 1);
export const grow = (at, s, l, e = slide) =>
  e(Math.min(1, Math.max(0, (at - s) / l)));
export const mix = (a, b, k) => a + (b - a) * k;
export const pop = (at, s) => {
  const x = Math.min(1, Math.max(0, (at - s) / 0.6));
  return x === 0 ? 0 : 1 - Math.exp(-7 * x) * Math.cos(9 * x);
};
/** `ink` is the card's word color: the grid is drawn in it, faintly, so it suits any card. */
export function scene(id, at, ink, win, build) {
  K.begin(id);
  const L = [];
  const put = (art, u, v, w, s = 1, r = 0, o = 1) => {
      const [x, y] = K.P(u, v, w);
      L.push(K.G(art, x, y, s, r, o));
    },
    xy = (art, x, y, s = 1, r = 0, o = 1) => L.push(K.G(art, x, y, s, r, o));
  const gr = (u, w, a, b, o) => L.push(K.ground(id + "sh", u, w, a, b, o)),
    sh = (x, y, a, b, o = 1) =>
      L.push(
        `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(-15) scale(${a} ${b})" opacity="${o.toFixed(2)}"><circle r="100" fill="url(#${id}sh)"/></g>`
      );
  build({ put, xy, gr, sh });
  return `<defs>${K.takeDefs()}${K.shadow(id + "sh")}</defs>${K.grid(ink, ink === "#000000" ? 0.2 : 0.24, 1.8, win)}${L.join("")}`;
}
// ---- small icons for the chips, 96 units square
export const dot = (x, y, r, c) =>
    `<path d="${K.RR(x - r, y - r, r * 2, r * 2, r)}" fill="${c}"/>`,
  box = (x, y, w, h, r, c, o = 1) =>
    `<path d="${K.RR(x, y, w, h, r)}" fill="${c}"${o < 1 ? ` opacity="${o.toFixed(2)}"` : ""}/>`;
export const W = "#ffffff",
  DARK = "#17343c",
  BODY = "#8f88b8";
export const HEAD = (c) => dot(0, -13, 13, c) + box(-25, 6, 50, 24, 12, c);
export const LENS = (c = W) =>
  `<path d="${K.RR(-25, -27, 38, 38, 19)}" fill="none" stroke="${c}" stroke-width="8"/>` +
  K.line([9, 8], [24, 24], c, 9);
export const DOWN =
  K.pline(
    [
      [0, -24],
      [0, 14],
    ],
    W,
    9
  ) +
  K.pline(
    [
      [-16, 0],
      [0, 16],
      [16, 0],
    ],
    W,
    9
  ) +
  K.line([-18, 28], [18, 28], W, 8);
export const UP =
  K.pline(
    [
      [0, 28],
      [0, -12],
    ],
    W,
    9
  ) +
  K.pline(
    [
      [-16, 2],
      [0, -14],
      [16, 2],
    ],
    W,
    9
  ) +
  K.line([-18, -28], [18, -28], W, 8);
export const KEY =
  `<path d="${K.RR(-27, -15, 28, 28, 14)}" fill="none" stroke="#ffffff" stroke-width="8"/>` +
  K.pline(
    [
      [2, 0],
      [27, 0],
      [27, 12],
    ],
    W,
    8
  ) +
  K.line([15, 0], [15, 10], W, 8);
export const EYE =
  K.pline(
    [
      [-28, 0],
      [-14, -14],
      [0, -18],
      [14, -14],
      [28, 0],
      [14, 14],
      [0, 18],
      [-14, 14],
      [-28, 0],
    ],
    W,
    6
  ) + dot(0, 0, 8, W);
export const CLOCK =
  `<path d="${K.RR(-27, -27, 54, 54, 27)}" fill="none" stroke="#ffffff" stroke-width="8"/>` +
  K.pline(
    [
      [0, -14],
      [0, 2],
      [12, 10],
    ],
    W,
    8
  );
export const rowsOf = (w, x, y, gap) =>
  w.map((l, i) => [x, y + i * gap, l]).filter((r) => r[2]);
/** An article: a sheet of text in any of the kit's colors. */
export const article = (look, title, line, p = 1) =>
  K.slab(K.LOOK[look]) +
  K.line([-150, -186], [100, -186], title, 13) +
  K.line([-150, -152], [20, -152], title, 13) +
  K.write(
    rowsOf(
      [292, 276, 300, 210, 0, 296, 284, 300, 268, 150, 0, 290, 230],
      -150,
      -104,
      24
    ),
    p,
    line,
    7
  );
/** A line that draws itself from one point to another. */
export const thread = (a, b, t, c) => {
  if (t <= 0.01) return "";
  const p = [
      a,
      [a[0] + (b[0] - a[0]) * 0.4, a[1]],
      [b[0] - (b[0] - a[0]) * 0.4, b[1]],
      b,
    ],
    q = (k) => {
      const u = 1 - k;
      return [0, 1]
        .map((i) =>
          (
            u * u * u * p[0][i] +
            3 * u * u * k * p[1][i] +
            3 * u * k * k * p[2][i] +
            k * k * k * p[3][i]
          ).toFixed(1)
        )
        .join(" ");
    };
  return `<path d="M${Array.from({ length: 25 }, (_, i) => q((t * i) / 24)).join("L")}" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
};
export const onPage = (z, x, y, u, v) => {
  const [a, b] = K.P(u, v);
  return [x + a * z, y + b * z];
};
