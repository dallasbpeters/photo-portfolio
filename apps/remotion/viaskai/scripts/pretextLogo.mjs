/**
 * The Pretex[t] kit's logo SVG, as the pieces the film's logo scene draws
 * (src/Story.tsx): fitted into its 1537-wide frame and put in its order,
 * "]", "[", t e x, t, p r e. Used by src/pretextData.ts for the logo a render
 * is given, and by scripts/sync-pretext-logo.mjs to bake in the default.
 *
 * The logo must be nine paths: p r e and the t in ink; t e x and the two
 * brackets in mint (#00ab8c).
 */
export const WIDTH = 1537;
export const HEIGHT = 425;
const MINT = /#00ab8[bc]/i;
const TOKEN = /[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g;
const ARGS = { c: 6, h: 1, l: 2, m: 2, v: 1, z: 0 };
const f3 = (n) => Math.round(n * 1000) / 1000;

export const pretextFromSvg = (svg) => {
  const vb = (svg.match(/viewBox="([^"]+)"/)?.[1] ?? "")
    .split(/[\s,]+/)
    .map(Number);
  if (vb.length !== 4 || vb.some(Number.isNaN)) {
    throw new Error("The logo has no viewBox.");
  }
  const k = WIDTH / vb[2];
  const P = (x, y) => `${f3((x - vb[0]) * k)},${f3((y - vb[1]) * k)}`;

  const absolute = (d) => {
    const t = d.match(TOKEN) ?? [];
    const out = [];
    const pts = [];
    let x = 0,
      y = 0,
      sx = 0,
      sy = 0,
      cmd = "",
      i = 0;
    while (i < t.length) {
      if (/[a-z]/i.test(t[i])) {
        cmd = t[i];
        i += 1;
      }
      const lo = cmd.toLowerCase();
      const rel = cmd === lo;
      if (!(lo in ARGS)) {
        throw new Error(`The logo uses "${cmd}", which the film can't draw.`);
      }
      const v = t.slice(i, i + ARGS[lo]).map(Number);
      i += ARGS[lo];
      const ox = rel ? x : 0,
        oy = rel ? y : 0;
      if (lo === "m") {
        x = ox + v[0];
        y = oy + v[1];
        sx = x;
        sy = y;
        out.push(`M${P(x, y)}`);
        cmd = rel ? "l" : "L";
      } else if (lo === "l") {
        x = ox + v[0];
        y = oy + v[1];
        out.push(`L${P(x, y)}`);
      } else if (lo === "h") {
        x = (rel ? x : 0) + v[0];
        out.push(`L${P(x, y)}`);
      } else if (lo === "v") {
        y = (rel ? y : 0) + v[0];
        out.push(`L${P(x, y)}`);
      } else if (lo === "c") {
        const c1 = [ox + v[0], oy + v[1]],
          c2 = [ox + v[2], oy + v[3]];
        x = ox + v[4];
        y = oy + v[5];
        out.push(`C${P(...c1)} ${P(...c2)} ${P(x, y)}`);
        pts.push(c1, c2);
      } else {
        x = sx;
        y = sy;
        out.push("Z");
      }
      pts.push([x, y]);
    }
    const xs = pts.map((p) => (p[0] - vb[0]) * k),
      ys = pts.map((p) => (p[1] - vb[1]) * k);
    return {
      box: {
        x0: Math.min(...xs),
        x1: Math.max(...xs),
        y0: Math.min(...ys),
        y1: Math.max(...ys),
      },
      d: out.join(""),
    };
  };

  const paths = [...svg.matchAll(/<path\b[^>]*>/g)].map(([tag]) => ({
    ...absolute(tag.match(/\sd="([^"]+)"/)?.[1] ?? ""),
    mint: MINT.test(tag),
  }));
  const byX = (a, b) => a.box.x0 - b.box.x0;
  const mint = paths.filter((p) => p.mint).sort(byX);
  const ink = paths.filter((p) => !p.mint).sort(byX);
  if (mint.length !== 5 || ink.length !== 4) {
    throw new Error(
      `The logo needs 5 mint and 4 ink paths; it has ${mint.length} and ${ink.length}.`
    );
  }
  const [open, close] = mint.slice(3);
  const t = ink[3];
  const g = [open.box, close.box, t.box];
  return {
    PRETEXT: [
      { d: close.d, kind: "bracket" },
      { d: open.d, kind: "bracket" },
      ...mint.slice(0, 3).map((p) => ({ d: p.d, kind: "mint" })),
      { d: t.d, kind: "ink" },
      ...ink.slice(0, 3).map((p) => ({ d: p.d, kind: "ink" })),
    ],
    PRETEXT_GROUP: {
      x0: Math.round(Math.min(...g.map((b) => b.x0))),
      x1: Math.round(Math.max(...g.map((b) => b.x1))),
      y0: Math.round(Math.min(...g.map((b) => b.y0))),
      y1: Math.round(Math.max(...g.map((b) => b.y1))),
    },
    PRETEXT_VB: [WIDTH, HEIGHT],
  };
};
