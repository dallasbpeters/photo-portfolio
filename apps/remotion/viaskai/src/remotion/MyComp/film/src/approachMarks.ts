/* eslint-disable @typescript-eslint/ban-ts-comment -- this fixed geometry table is authored as plain JavaScript. */
// @ts-nocheck
/**
 * One set of 625 marks that carries the film from scattered evidence to a
 * decision. They take the brand guide's card drawings in turn, each with the
 * meaning the guide gives it (Flow Lines: the mess. Network: sources. Target:
 * the decision. Dot Grid: your data. Bubbles: people. Layers: drafts. Steps:
 * progress), and end as the two brackets of the logo.
 *
 * draw(ctx, seconds, color) depends on nothing but the time, so any frame can
 * be drawn on its own.
 */
import { LOGO_IN, place, type Timing } from "./approachScript.mjs";

const N = 625,
  TAU = Math.PI * 2,
  MINT = "#00ab8c";
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const io = (x) => {
  x = clamp(x);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};
const out = (x) => 1 - (1 - clamp(x)) ** 4;
const lerp = (a, b, t) => a + (b - a) * t;
const rng = (s) => () => {
  s |= 0;
  s = (s + 0x6d_2b_79_f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
  return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
};

export interface MarksInput {
  /** The brackets of the logo as small rectangles where they sit on the frame, and their colour. */
  brackets: [number, number, number, number][];
  color: string;
  height: number;
  /** Which mark goes where in each drawing (approachOrder.ts). Rows it lacks are worked out here, about a second each. */
  order?: number[][];
  /** The film's clock, from timing(). */
  time: Timing;
  width: number;
}
export function createMarks({
  width,
  height,
  time,
  brackets: pieces,
  color: tintColor,
  order = [],
}: MarksInput) {
  const vertical = height > width,
    U = Math.min(width, height) / 1080,
    at = place(vertical),
    CX = at.cx * U,
    CY = at.cy * U,
    S = at.size * U,
    who = [time.parts.who.a, time.parts.who.z],
    LOGOT = time.logoAt - 0.15;
  // split a set of lines into exactly n marks, by length
  const px = (u) => CX + (u - 0.5) * S,
    py = (v) => CY + (v - 0.5) * S;
  const LW = 3.4 * U;
  function split(segs, n) {
    const L = segs.map((s) => Math.hypot(s[2] - s[0], s[3] - s[1])),
      tot = L.reduce((a, b) => a + b, 0);
    const c = L.map((l) => Math.max(1, Math.floor((l / tot) * n)));
    let left = n - c.reduce((a, b) => a + b, 0);
    const order = L.map((l, i) => [l / c[i], i])
      .sort((a, b) => b[0] - a[0])
      .map((q) => q[1]);
    for (let k = 0; left !== 0; k = (k + 1) % order.length) {
      const i = order[k];
      if (left > 0) {
        c[i]++;
        left--;
      } else if (c[i] > 1) {
        c[i]--;
        left++;
      }
    }
    return c;
  }
  function chop(segs, counts) {
    const r = [];
    segs.forEach((s, i) => {
      const n = counts[i],
        dx = (s[2] - s[0]) / n,
        dy = (s[3] - s[1]) / n,
        a = Math.atan2(dy, dx),
        l = Math.hypot(dx, dy);
      for (let k = 0; k < n; k++) {
        r.push({
          a,
          l: l + 1.2,
          o: s[5] === undefined ? 1 : s[5],
          w: s[4] || LW,
          x: s[0] + dx * (k + 0.5),
          y: s[1] + dy * (k + 0.5),
        });
      }
    });
    return r;
  }
  const G = 25;
  const FJ = (() => {
    const R = rng(9);
    return Array.from({ length: N }, () => [
      R() - 0.5,
      R() - 0.5,
      R() - 0.5,
      R() - 0.5,
    ]);
  })();
  const flow = (t) => {
    const r = [],
      st = S / G;
    for (let j = 0; j < G; j++) {
      for (let i = 0; i < G; i++) {
        const x = (i + 0.5) * 4,
          y = (j + 0.5) * 4,
          sh = 1.7 * 3 + t * 0.22;
        const a =
          Math.sin(x * 0.07 + sh) * Math.cos(y * 0.07 - sh) * Math.PI +
          FJ[j * G + i][0] * 1.5;
        const J = FJ[j * G + i];
        r.push({
          a,
          l: st * (0.75 + 0.5 * (J[3] + 0.5)),
          o: 1,
          w: LW,
          x: px((i + 0.5) / G) + J[1] * st * 0.8,
          y: py((j + 0.5) / G) + J[2] * st * 0.8,
        });
      }
    }
    return r;
  };
  const dots = (t) => {
    const r = [];
    for (let j = 0; j < G; j++) {
      for (let i = 0; i < G; i++) {
        const p = Math.max(0, 1 - Math.abs(((t * 7) % (G + 12)) - 6 - j) / 2.2);
        r.push({
          a: 0,
          l: 0.01,
          o: 1,
          w: 9 + 7 * p,
          x: px((i + 0.5) / G),
          y: py((j + 0.5) / G),
        });
      }
    }
    return r;
  };
  // network: points with lines to the points nearest them
  const NET = (() => {
    const R = rng(41),
      n = [];
    let guard = 0;
    while (n.length < 26 && guard++ < 9000) {
      const p = [0.06 + R() * 0.88, 0.06 + R() * 0.88];
      if (n.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.145)) {
        n.push(p);
      }
    }
    const E = new Set();
    n.forEach((p, i) =>
      n
        .map((q, k) => [k, Math.hypot(q[0] - p[0], q[1] - p[1])])
        .filter((q) => q[0] !== i)
        .sort((a, b) => a[1] - b[1])
        .slice(0, 3)
        .forEach((q) => E.add([Math.min(i, q[0]), Math.max(i, q[0])].join()))
    );
    const e = [...E].map((s) => s.split(",").map(Number));
    const base = e.map(([a, b]) => [
      px(n[a][0]),
      py(n[a][1]),
      px(n[b][0]),
      py(n[b][1]),
    ]);
    return { c: split(base, N - n.length), e, n };
  })();
  const HUB = NET.n.reduce(
    (m, p, i) =>
      Math.hypot(p[0] - 0.45, p[1] - 0.5) <
      Math.hypot(NET.n[m][0] - 0.45, NET.n[m][1] - 0.5)
        ? i
        : m,
    0
  );
  const network = (t) => {
    const P = NET.n.map((p, i) => [
      px(p[0]) + Math.sin(t * 0.8 + i * 2.1) * 9,
      py(p[1]) + Math.cos(t * 0.7 + i * 1.3) * 9,
    ]);
    return chop(
      NET.e.map(([a, b]) => [...P[a], ...P[b]]),
      NET.c
    ).concat(
      P.map((p, i) => ({
        a: 0,
        c: i === HUB ? 1 : 0,
        l: 0.01,
        o: 1,
        w: i === HUB ? 34 : 15,
        x: p[0],
        y: p[1],
      }))
    );
  };
  const sheets = (t) => {
    const s = [],
      n = 7;
    for (let i = 0; i < n; i++) {
      const k = i - 3,
        y = CY - k * 78 + Math.sin(t * 1.1 - i * 0.55) * 9,
        a = 385,
        b = 150;
      const q = [
        [CX - a, y],
        [CX, y - b],
        [CX + a, y],
        [CX, y + b],
      ];
      q.forEach((p, m) => s.push([...p, ...q[(m + 1) % 4]]));
    }
    return s;
  };
  const LC = split(sheets(0), N);
  const layers = (t) => chop(sheets(t), LC);
  const stairs = () => {
    const n = 6,
      w = S / n,
      x0 = px(0),
      y0 = py(0.95),
      s = [];
    let y = y0;
    for (let i = 0; i < n; i++) {
      const top = y0 - ((i + 1) / n) * S * 0.88;
      s.push(
        [x0 + i * w, y, x0 + i * w, top],
        [x0 + i * w, top, x0 + (i + 1) * w, top]
      );
      if (i) {
        s.push([x0 + i * w, y, x0 + i * w, y0]);
      }
      y = top;
    }
    s.push([x0 + S, y, x0 + S, y0], [x0 + S, y0, x0, y0]);
    return s;
  };
  const SC = split(stairs(), N);
  const steps = () => chop(stairs(), SC);
  const ring = (cx, cy, r, n, o = 1, w = LW) =>
    Array.from({ length: n }, (_, i) => {
      const a = ((i + 0.5) / n) * TAU - Math.PI / 2;
      return {
        a: a + Math.PI / 2,
        l: (TAU * r) / n + 1.4,
        o,
        w,
        x: cx + Math.cos(a) * r,
        y: cy + Math.sin(a) * r,
      };
    });
  // six circles, one for each audience on the site
  const BUB = [
    [0.3, 0.27, 0.235],
    [0.77, 0.19, 0.16],
    [0.83, 0.56, 0.16],
    [0.5, 0.67, 0.155],
    [0.215, 0.7, 0.105],
    [0.7, 0.9, 0.095],
  ];
  const BN = (() => {
    const tot = BUB.reduce((a, b) => a + b[2], 0),
      c = BUB.map((b) => Math.floor((b[2] / tot) * N));
    c[0] += N - c.reduce((a, b) => a + b, 0);
    return c;
  })();
  const bubbles = (t) =>
    BUB.flatMap((b, i) => {
      let o = 1,
        w = LW;
      if (t > who[0] && t < who[1] + 2) {
        const k = out((t - time.roles[i]) / 0.5),
          f = clamp((t - who[0]) / 1);
        o = lerp(1, lerp(0.3, 1, k), f);
        w = LW * (1 + 0.7 * k);
      }
      return ring(
        px(b[0]) + Math.sin(t * 0.6 + i * 1.9) * 8,
        py(b[1]) + Math.cos(t * 0.55 + i * 2.7) * 8,
        b[2] * S,
        BN[i],
        o,
        w
      );
    });
  const TR = 7,
    TN = (() => {
      const c = [],
        tot = (TR * (TR + 1)) / 2;
      for (let i = 1; i <= TR; i++) {
        c.push(Math.floor((i / tot) * (N - 5)));
      }
      c[TR - 1] += N - 5 - c.reduce((a, b) => a + b, 0);
      return c;
    })();
  const target = (t) =>
    TN.flatMap((n, i) =>
      ring(
        CX,
        CY,
        ((i + 1) / TR) * S * 0.48 + Math.sin(t * 1.5 - i * 0.7) * 6,
        n
      )
    ).concat(
      Array.from({ length: 5 }, () => ({
        a: 0,
        c: 1,
        l: 0.01,
        o: 1,
        w: 40,
        x: CX,
        y: CY,
      }))
    );

  const brk = Array.from({ length: N }, (_, i) => {
    const [x, y, w, h] = pieces[i % pieces.length];
    return { a: 0, l: w + 0.8, o: 1, w: h + 0.8, x: x + w / 2, y: y + h / 2 };
  });
  const brackets = () => brk;

  /* which drawing comes with which line; each move starts a touch before it */
  const PLAN = [
    ["pile", flow],
    ["claim", network],
    ["expert", target],
    ["show", dots],
    ["fit", bubbles],
    ["pretext", layers],
    ["source", network],
    ["approve", steps],
    ["who", bubbles],
    ["decide", target],
    ["logo", brackets],
  ].map(([id, f]) => [time.lines[id].a - 0.15, f]);
  const MORPH = 0.95,
    SPREAD = 0.45;
  // least total travel between two drawings
  function assign(A, B) {
    const n = A.length,
      c = (i, j) => {
        const dx = A[i].x - B[j].x,
          dy = A[i].y - B[j].y;
        return dx * dx + dy * dy;
      };
    const u = new Float64Array(n + 1),
      v = new Float64Array(n + 1),
      p = new Int32Array(n + 1),
      way = new Int32Array(n + 1);
    for (let i = 1; i <= n; i++) {
      p[0] = i;
      let j0 = 0;
      const minv = new Float64Array(n + 1).fill(Number.POSITIVE_INFINITY),
        used = new Uint8Array(n + 1);
      do {
        used[j0] = 1;
        const i0 = p[j0];
        let d = Number.POSITIVE_INFINITY,
          j1 = 0;
        for (let j = 1; j <= n; j++) {
          if (!used[j]) {
            const cur = c(i0 - 1, j - 1) - u[i0] - v[j];
            if (cur < minv[j]) {
              minv[j] = cur;
              way[j] = j0;
            }
            if (minv[j] < d) {
              d = minv[j];
              j1 = j;
            }
          }
        }
        for (let j = 0; j <= n; j++) {
          if (used[j]) {
            u[p[j]] += d;
            v[j] -= d;
          } else {
            minv[j] -= d;
          }
        }
        j0 = j1;
      } while (p[j0] !== 0);
      do {
        const j1 = way[j0];
        p[j0] = p[j1];
        j0 = j1;
      } while (j0);
    }
    const r = new Int32Array(n);
    for (let j = 1; j <= n; j++) {
      r[p[j] - 1] = j - 1;
    }
    return r;
  }

  const PERM = order.length
    ? order.slice(0, PLAN.length)
    : [Array.from({ length: N }, (_, i) => i)];
  for (let k = PERM.length; k < PLAN.length; k++) {
    const A = PLAN[k - 1][1](PLAN[k][0]),
      B = PLAN[k][1](PLAN[k][0] + 1),
      prev = PERM[k - 1];
    PERM.push(
      Array.from(
        assign(
          prev.map((s) => A[s]),
          B
        )
      )
    );
  }
  const HALF = Math.PI / 2;
  function marks(t) {
    let k = -1;
    while (k + 1 < PLAN.length && t >= PLAN[k + 1][0]) {
      k++;
    }
    if (k < 0) {
      return [];
    }
    const [t0, fn] = PLAN[k],
      B = fn(t),
      pb = PERM[k];
    if (k === 0) {
      return B.map((m) => {
        const d = clamp((m.x - px(0)) / S) * 0.8 + 0.15;
        const g = out((t - t0 - d) / 0.7);
        return { ...m, l: m.l * g, o: g > 0 ? 1 : 0 };
      });
    }
    if (t > t0 + MORPH + SPREAD + 0.05) {
      return pb.map((s) => B[s]);
    }
    const A = PLAN[k - 1][1](t),
      pa = PERM[k - 1];
    return pb.map((sb, i) => {
      const a = A[pa[i]],
        b = B[sb];
      const d =
        clamp(((a.x - px(0)) / S) * 0.6 + ((a.y - py(0)) / S) * 0.4) * SPREAD;
      const g = io((t - t0 - d) / MORPH);
      let da = (b.a - a.a) % Math.PI;
      if (da > HALF) {
        da -= Math.PI;
      }
      if (da < -HALF) {
        da += Math.PI;
      }
      const bend = Math.sin(g * Math.PI) * 26 * Math.sin(i * 7.3),
        dx = b.x - a.x,
        dy = b.y - a.y,
        L = Math.hypot(dx, dy) || 1,
        z = Math.min(1, L / 120);
      return {
        a: a.a + da * g,
        c: lerp(a.c || 0, b.c || 0, g),
        l: lerp(a.l, b.l, g),
        o: lerp(a.o, b.o, g),
        w: lerp(a.w, b.w, g),
        x: a.x + dx * g - (dy / L) * bend * z,
        y: a.y + dy * g + (dx / L) * bend * z,
      };
    });
  }

  /** 0 to 1: how far the marks have handed over to the logo itself. */
  const handover = (t) => io((t - LOGOT - LOGO_IN) / 0.6);
  function draw(c, t, color) {
    if (t < PLAN[0][0]) {
      return;
    }
    const gone = 1 - clamp((t - LOGOT - LOGO_IN - 0.5) / 0.25);
    if (gone <= 0) {
      return;
    }
    const tint = t > LOGOT ? clamp((t - LOGOT - 0.3) / 0.8) : 0;
    const pass = (style, alpha) => {
      c.strokeStyle = style;
      c.fillStyle = style;
      for (const m of now) {
        const al = alpha(m) * m.o * gone;
        if (al <= 0 || m.l <= 0) {
          continue;
        }
        c.globalAlpha = al;
        if (m.l < (t < LOGOT ? m.w * 0.6 : 0.2) || (m.c || 0) > 0.25) {
          c.beginPath();
          c.arc(m.x, m.y, m.w / 2, 0, TAU);
          c.fill();
          continue;
        }
        const dx = (Math.cos(m.a) * m.l) / 2,
          dy = (Math.sin(m.a) * m.l) / 2;
        c.lineWidth = m.w;
        c.beginPath();
        c.moveTo(m.x - dx, m.y - dy);
        c.lineTo(m.x + dx, m.y + dy);
        c.stroke();
      }
    };
    const now = marks(t);
    pass(color, (m) => (1 - tint) * (1 - (m.c || 0)));
    pass(MINT, (m) => m.c || 0);
    if (tint > 0) {
      pass(tintColor, (m) => tint * (1 - (m.c || 0)));
    }
    c.globalAlpha = 1;
  }
  return { draw, handover, order: PERM };
}
