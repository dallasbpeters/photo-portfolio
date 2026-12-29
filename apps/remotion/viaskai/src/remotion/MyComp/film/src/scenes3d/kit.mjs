// The viaskai 3D drawings: sheets, pages, chips, the plate and the grid they stand on, as SVG markup.
// Parallel projection: u runs along a sheet, v down it, w toward you, so a slide along any of them is a plain x/y move.
export const AX = { u: [0.788, -0.211], v: [0, 0.94], w: [0.616, 0.27] };
export const P = (u, v, w = 0) => [
  u * AX.u[0] + w * AX.w[0],
  u * AX.u[1] + v * AX.v[1] + w * AX.w[1],
];
const f = (n) => +n.toFixed(1),
  pt = (u, v, w = 0) => P(u, v, w).map(f).join(" ");
const poly = (a) => "M" + a.map((p) => pt(...p)).join("L") + "Z";
let defs = "",
  gid = 0,
  pre = "k";
export const begin = (p = "k") => {
  defs = "";
  gid = 0;
  pre = p;
};
export const takeDefs = () => {
  const d = defs;
  defs = "";
  return d;
};
const lin = (a, b, st) => {
  const id = pre + ++gid,
    A = P(...a),
    B = P(...b);
  defs += `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(A[0])}" y1="${f(A[1])}" x2="${f(B[0])}" y2="${f(B[1])}">${st.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`;
  return `url(#${id})`;
};
const path = (d, c, x = "") => `<path d="${d}" fill="${c}"${x}/>`;
export const line = (a, b, c, w) =>
  `<path d="M${pt(...a)}L${pt(...b)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
export const pline = (a, c, w, x = "") =>
  `<path d="M${a.map((p) => pt(p[0], p[1])).join("L")}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${x}/>`;
const K = 0.5523;
export const RR = (x, y, w, h, r) => {
  const k = r * K,
    q = (...a) => a.map(([u, v]) => pt(u, v)).join(" ");
  return `M${q([x + r, y])}L${q([x + w - r, y])}C${q([x + w - r + k, y], [x + w, y + r - k], [x + w, y + r])}L${q([x + w, y + h - r])}C${q([x + w, y + h - r + k], [x + w - r + k, y + h], [x + w - r, y + h])}L${q([x + r, y + h])}C${q([x + r - k, y + h], [x, y + h - r + k], [x, y + h - r])}L${q([x, y + r])}C${q([x, y + r - k], [x + r - k, y], [x + r, y])}Z`;
};
const arc = (cx, cy, r, a0, n = 8) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = ((a0 + (90 * i) / n) * Math.PI) / 180;
    return [cx + r * Math.cos(t), cy + r * Math.sin(t)];
  });
export const CW = 400,
  CH = 500,
  L = -200,
  T = -250;
// A rounded slab: front face plus the side you can see (left and top).
export function slab({
  w = CW,
  h = CH,
  r = 20,
  d = 18,
  front,
  side,
  rim = "#ffffff",
}) {
  const x = -w / 2,
    y = -h / 2;
  const run = [
    ...arc(x + r, y + h - r, r, 90).slice(4),
    ...arc(x + r, y + r, r, 180),
    ...arc(x + w - r, y + r, r, 270).slice(0, 5),
  ];
  return (
    path(
      poly([
        ...run.map((p) => [...p, 1.5]),
        ...run
          .slice()
          .reverse()
          .map((p) => [...p, -d]),
      ]),
      lin(
        [x, h / 2],
        [w / 2, y],
        [
          [0, side[0]],
          [0.55, side[1]],
          [1, side[2]],
        ]
      )
    ) +
    path(RR(x, y, w, h, r), lin([0, y], [0, h / 2], front)) +
    (rim
      ? `<path d="${RR(x + 1.2, y + 1.2, w - 2.4, h - 2.4, r - 1)}" fill="none" stroke="${rim}" stroke-opacity=".7" stroke-width="2"/>`
      : "")
  );
}
export const LOOK = {
  mint: {
    front: [
      [0, "#d9fbee"],
      [1, "#7fd9b8"],
    ],
    side: ["#2c7a68", "#8fe6c6", "#e9fff7"],
  },
  violet: {
    front: [
      [0, "#e3dcff"],
      [1, "#a79bf0"],
    ],
    side: ["#5a4bb0", "#b9aef7", "#f3f0ff"],
  },
  cream: {
    front: [
      [0, "#fff4e6"],
      [1, "#f3b592"],
    ],
    side: ["#c25a3f", "#f8cfb4", "#fff8f0"],
  },
  coral: {
    front: [
      [0, "#ffc3ae"],
      [1, "#e2705a"],
    ],
    side: ["#8f332b", "#f3a18c", "#ffe3d9"],
  },
  forest: {
    front: [
      [0, "#2f7565"],
      [1, "#17343c"],
    ],
    side: ["#0d2229", "#3f8f7a", "#9fe3c9"],
  },
  paper: {
    front: [
      [0, "#ffffff"],
      [0.45, "#f5f2ff"],
      [1, "#d5cff8"],
    ],
    side: ["#8d86c9", "#d6d0f6", "#ffffff"],
  },
};
const INK = "#0d0c12";
// ---- source sheets. `ring` goes round the part a finding was read from.
const bar = (x, y0, h, w, c) =>
  path(
    poly([
      [x, y0],
      [x, y0 - h],
      [x + w, y0 - h],
      [x + w, y0],
    ]),
    c
  );
const dots = (a, b, c, w, gap) => {
  const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / gap);
  return Array.from({ length: n + 1 }, (_, i) => {
    const q = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
    return line(q, [q[0], q[1] + 0.5], c, w);
  }).join("");
};
export const sheet = {
  bars: () =>
    slab(LOOK.mint) +
    line([L + 44, T + 420], [L + 356, T + 420], "#ffffff", 5) +
    [96, 150, 206, 262, 320]
      .map((h, i) =>
        bar(L + 56 + i * 60, T + 418, h, 40, i > 1 ? "#e2705a" : "#2f7565")
      )
      .join(""),
  curve: () =>
    slab(LOOK.violet) +
    pline(
      [
        [L + 48, T + 64],
        [L + 48, T + 430],
        [L + 356, T + 430],
      ],
      "#ffffff",
      5
    ) +
    pline(
      [
        [L + 50, T + 96],
        [L + 110, T + 96],
        [L + 110, T + 150],
        [L + 168, T + 150],
        [L + 168, T + 226],
        [L + 226, T + 226],
        [L + 226, T + 300],
        [L + 286, T + 300],
        [L + 286, T + 372],
        [L + 346, T + 372],
      ],
      INK,
      13
    ),
  forest: () =>
    slab(LOOK.forest) +
    dots([L + 240, T + 60], [L + 240, T + 440], "#9fe3c9", 4, 17) +
    [
      [150, 60],
      [180, 74],
      [132, 48],
      [164, 84],
    ]
      .map(
        ([c, q], i) =>
          line(
            [L + c - q, T + 100 + i * 62],
            [L + c + q, T + 100 + i * 62],
            "#eafff6",
            6
          ) + path(RR(L + c - 15, T + 85 + i * 62, 30, 30, 4), "#ffffff")
      )
      .join("") +
    path(
      poly([
        [L + 92, T + 386],
        [L + 154, T + 352],
        [L + 216, T + 386],
        [L + 154, T + 420],
      ]),
      "#f08a72"
    ),
  table: (hot = -1) => {
    let s = slab(LOOK.cream) + path(RR(L + 34, T + 44, 332, 56, 10), "#e2705a");
    for (const [a, b] of [
      [56, 136],
      [190, 236],
      [290, 338],
    ])
      s += line([L + a, T + 72], [L + b, T + 72], "#ffffff", 9);
    for (let i = 0; i < 7; i++) {
      const y = T + 138 + i * 50,
        h = i === hot;
      if (h) s += path(RR(L + 26, y - 25, 348, 50, 10), "#2f7565");
      const c = h ? "#ffffff" : "#b4553f";
      s +=
        line(
          [L + 56, y],
          [L + 56 + [92, 70, 104, 80, 96, 62, 86][i], y],
          c,
          8
        ) +
        line([L + 190, y], [L + 234, y], c, 8) +
        line(
          [L + 290, y],
          [L + [336, 326, 340, 330, 338, 322, 334][i], y],
          c,
          8
        );
    }
    return s;
  },
  text: () => {
    let s =
      slab(LOOK.coral) +
      line([L + 50, T + 64], [L + 300, T + 64], "#ffffff", 13) +
      line([L + 50, T + 98], [L + 220, T + 98], "#ffffff", 13);
    for (let i = 0; i < 13; i++) {
      const w = [292, 276, 300, 210, 0, 296, 284, 300, 268, 150, 0, 290, 230][
        i
      ];
      if (w)
        s += line(
          [L + 50, T + 146 + i * 24],
          [L + 50 + w, T + 146 + i * 24],
          "#7c2a22",
          7
        );
    }
    return s;
  },
};
// ---- small drawings that a finding carries. Drawn in a box from (-1,-1) to (1,1) times q.
export const glyph = {
  bars: (q, c = "#e2705a", o = INK) =>
    line([-q, q * 0.8], [q, q * 0.8], o, q * 0.09) +
    [0.55, 1.0, 1.5]
      .map((h, i) =>
        bar(-q * 0.86 + i * q * 0.62, q * 0.76, q * h, q * 0.46, c)
      )
      .join(""),
  up: (q, c = "#6a5bd6", o = INK) =>
    pline(
      [
        [-q * 0.9, -q * 0.85],
        [-q * 0.9, q * 0.82],
        [q * 0.95, q * 0.82],
      ],
      o,
      q * 0.09
    ) +
    pline(
      [
        [-q * 0.62, q * 0.5],
        [-q * 0.1, q * 0.12],
        [q * 0.2, q * 0.2],
        [q * 0.78, -q * 0.62],
      ],
      c,
      q * 0.2
    ) +
    pline(
      [
        [q * 0.3, -q * 0.66],
        [q * 0.8, -q * 0.66],
        [q * 0.8, -q * 0.16],
      ],
      c,
      q * 0.2
    ),
  down: (q, c = "#6a5bd6", o = INK) =>
    pline(
      [
        [-q * 0.9, -q * 0.85],
        [-q * 0.9, q * 0.82],
        [q * 0.95, q * 0.82],
      ],
      o,
      q * 0.09
    ) +
    pline(
      [
        [-q * 0.62, -q * 0.6],
        [-q * 0.1, -q * 0.2],
        [q * 0.2, -q * 0.1],
        [q * 0.78, q * 0.48],
      ],
      c,
      q * 0.2
    ),
  forest: (q, c = "#e2705a", o = INK) =>
    dots([q * 0.5, -q * 0.9], [q * 0.5, q * 0.9], o, q * 0.08, q * 0.2) +
    line([-q * 0.95, -q * 0.5], [q * 0.1, -q * 0.5], o, q * 0.09) +
    path(RR(-q * 0.62, -q * 0.68, q * 0.36, q * 0.36, q * 0.04), o) +
    path(
      poly([
        [-q * 0.95, q * 0.36],
        [-q * 0.35, q * 0.02],
        [q * 0.25, q * 0.36],
        [-q * 0.35, q * 0.7],
      ]),
      c
    ),
};
const TS = 212;
export const tile = (k) =>
  slab({
    w: TS,
    h: TS,
    r: 26,
    d: 34,
    front: LOOK.paper.front,
    side: {
      bars: LOOK.mint,
      up: LOOK.violet,
      down: LOOK.violet,
      forest: LOOK.forest,
    }[k].side,
  }) + glyph[k](68);
export const chip = (look, icon, z = 96, d = 22) =>
  slab({ w: z, h: z, r: 21, d, ...LOOK[look] }) + icon;
export const CHECK = pline(
    [
      [-22, 2],
      [-6, 20],
      [24, -18],
    ],
    "#ffffff",
    11
  ),
  CROSS =
    pline(
      [
        [-18, -18],
        [18, 18],
      ],
      "#ffffff",
      10
    ) +
    pline(
      [
        [18, -18],
        [-18, 18],
      ],
      "#ffffff",
      10
    );
export const SPEECH =
  path(RR(-28, -24, 56, 38, 9), "#ffffff") +
  path(
    poly([
      [-14, 12],
      [-14, 30],
      [6, 12],
    ]),
    "#ffffff"
  ) +
  line([-15, -11], [15, -11], INK, 5) +
  line([-15, 2], [5, 2], INK, 5);
export const PEN = pline(
  [
    [-22, 22],
    [-18, 6],
    [12, -24],
    [24, -12],
    [-6, 18],
    [-22, 22],
  ],
  "#ffffff",
  7
);
export const ASK =
  pline(
    [
      [-13, -14],
      [-8, -23],
      [4, -25],
      [14, -17],
      [12, -5],
      [0, 3],
      [0, 10],
    ],
    "#ffffff",
    9
  ) + path(RR(-5, 19, 10, 10, 5), "#ffffff");
// ---- manuscript
export function page() {
  const c = 62,
    r = 20,
    o = `M${pt(L + r, T)}L${pt(-L - c, T)}L${pt(-L, T + c)}L${pt(-L, -T - r)}C${pt(-L, -T - r + 11)} ${pt(-L - r + 11, -T)} ${pt(-L - r, -T)}L${pt(L + r, -T)}C${pt(L + r - 11, -T)} ${pt(L, -T - r + 11)} ${pt(L, -T - r)}L${pt(L, T + r)}C${pt(L, T + r - 11)} ${pt(L + r - 11, T)} ${pt(L + r, T)}Z`;
  const run = [
    ...arc(L + r, -T - r, r, 90).slice(4),
    ...arc(L + r, T + r, r, 180),
    [-L - c, T],
  ];
  return (
    path(
      poly([
        ...run.map((p) => [...p, 1.5]),
        ...run
          .slice()
          .reverse()
          .map((p) => [...p, -18]),
      ]),
      lin(
        [L, -T],
        [-L, T],
        [
          [0, "#8d86c9"],
          [0.5, "#d6d0f6"],
          [1, "#ffffff"],
        ]
      )
    ) +
    path(o, lin([-100, T], [120, -T], LOOK.paper.front)) +
    path(
      poly([
        [-L - c, T],
        [-L - c + 4, T + c - 4],
        [-L, T + c],
      ]),
      lin(
        [-L - c, T + c],
        [-L - 20, T + 20],
        [
          [0, "#9f97dd"],
          [1, "#e4e0fb"],
        ]
      )
    )
  );
}
const X0 = L + 44,
  X1 = -L - 44;
/** Lines that write themselves: p from 0 to 1 over the whole block. */
export const write = (rows, p, c, w) => {
  const n = rows.length;
  let s = "";
  rows.forEach(([x, y, len, cc], i) => {
    const q = Math.min(1, Math.max(0, p * (n * 0.6 + 0.4) - i * 0.6));
    if (q > 0.01) s += line([x, y], [x + len * q, y], cc || c, w);
  });
  return s;
};
export const titleLines = (p = 1) =>
  write(
    [
      [X0, T + 56, 214],
      [X0, T + 88, 150],
    ],
    p,
    INK,
    14
  );
export const abstract = (p = 1, bad = false) =>
  write(
    [
      [X0, T + 132, 306],
      [X0, T + 154, 290, bad ? "#e2552f" : 0],
      [X0, T + 176, 212, bad ? "#e2552f" : 0],
    ],
    p,
    "#8f88b8",
    7
  );
/** The discussion starts under the last results section, so a page with fewer sections has no hole in it. */
export const discussion = (p = 1, bad = false, n = 3) => {
  const y0 = T + 228 + n * 74,
    k = Math.max(2, Math.floor((T + 470 - y0) / 22) + 1);
  return write(
    Array.from({ length: k }, (_, i) => [
      X0,
      T + 468 - (k - 1 - i) * 22,
      i === k - 1 ? 236 : [308, 292, 300, 284][i % 4],
      bad && i === 0 ? "#e2552f" : 0,
    ]),
    p,
    "#8f88b8",
    7
  );
};
export const SLOT = (i) => [0, T + 236 + i * 74];
export const slotBox = (i) => {
  const x = X0,
    y = T + 206 + i * 74,
    w = 312,
    h = 60,
    r = 10,
    a = [
      ...arc(x + r, y + r, r, 180, 4),
      ...arc(x + w - r, y + r, r, 270, 4),
      ...arc(x + w - r, y + h - r, r, 0, 4),
      ...arc(x + r, y + h - r, r, 90, 4),
    ];
  a.push(a[0]);
  let d = "",
    run = 0,
    on = true;
  for (let k = 1; k < a.length; k++) {
    const [p, q] = [a[k - 1], a[k]],
      len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    let at = 0;
    while (at < len - 1e-6) {
      const step = Math.min((on ? 9 : 8) - run, len - at),
        m = (t) => [
          p[0] + ((q[0] - p[0]) * t) / len,
          p[1] + ((q[1] - p[1]) * t) / len,
        ];
      if (on)
        d += (run === 0 ? `M${pt(...m(at))}` : "") + `L${pt(...m(at + step))}`;
      at += step;
      run += step;
      if (run >= (on ? 9 : 8) - 1e-6) {
        run = 0;
        on = !on;
      }
    }
  }
  return (
    path(RR(x, y, w, h, r), "#ffffff", ' fill-opacity=".35"') +
    `<path d="${d}" fill="none" stroke="#a49bdc" stroke-width="2.4" stroke-linecap="round"/>`
  );
};
export function result(i, k, p, bad = false) {
  // one results section: its small figure and its lines
  const y = T + 206 + i * 74,
    g = Math.min(1, p * 2.2);
  if (p <= 0.01) return "";
  const [x, yy] = P(X0 + 36, y + 30);
  return (
    path(
      RR(X0, y, 72 * Math.max(0.05, g), 60, 8 * g + 1),
      bad ? "#ffd9c7" : "#ffffff"
    ) +
    (g > 0.6
      ? `<g transform="translate(${f(x)} ${f(yy)})" opacity="${f((g - 0.6) / 0.4)}">${glyph[k](21, bad ? "#e2552f" : undefined)}</g>`
      : "") +
    write(
      [
        [X0 + 90, y + 11, 216],
        [X0 + 90, y + 30, 200],
        [X0 + 90, y + 49, 132],
      ],
      Math.max(0, p * 1.35 - 0.35),
      bad ? "#e2552f" : "#8f88b8",
      7
    )
  );
}
export const shadow = (id = "sh") =>
  `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="100"><stop offset="0" stop-color="#1b1440" stop-opacity=".34"/><stop offset=".55" stop-color="#1b1440" stop-opacity=".14"/><stop offset="1" stop-color="#1b1440" stop-opacity="0"/></radialGradient>`;
export const tr = (x, y, s = 1, r = 0) =>
  `translate(${f(x)} ${f(y)})${r ? ` rotate(${f(r)})` : ""}${s !== 1 ? ` scale(${+s.toFixed(4)})` : ""}`;
export const G = (art, x, y, s = 1, r = 0, o = 1) =>
  o <= 0.005 || s <= 0.005
    ? ""
    : `<g transform="${tr(x, y, s, r)}"${o < 1 ? ` opacity="${+o.toFixed(3)}"` : ""}>${art}</g>`;

// ---- extra drawings for the other stories
export const checklist = (n = 6, ticked = 0, tapped = -1) => {
  let s = slab(LOOK.mint) + line([L + 50, T + 62], [L + 230, T + 62], INK, 14);
  for (let i = 0; i < n; i++) {
    const y = T + 104 + i * 62,
      on = i < ticked;
    s +=
      path(RR(L + 48, y, 44, 44, 10), on ? "#2f7565" : "#ffffff") +
      (on
        ? pline(
            [
              [L + 58, y + 23],
              [L + 67, y + 32],
              [L + 83, y + 13],
            ],
            "#ffffff",
            7
          )
        : "") +
      line(
        [L + 114, y + 14],
        [L + 114 + [220, 196, 232, 180, 210, 190][i], y + 14],
        on ? "#2f7565" : "#ffffff",
        8
      ) +
      line(
        [L + 114, y + 34],
        [L + 114 + [150, 120, 170, 96, 140, 110][i], y + 34],
        on ? "#2f7565" : "#ffffff",
        8
      );
  }
  return s;
};
/** A results section picked out with a tinted panel. */
const panel = (i) =>
  path(RR(X0 - 14, T + 197 + i * 74, 340, 78, 14), "#a4f0cf");
export const pageFull = (o = {}) =>
  page() +
  titleLines() +
  abstract() +
  (o.mark != null ? panel(o.mark) : "") +
  result(0, "bars", 1) +
  result(1, "forest", 1) +
  result(2, "down", 1) +
  discussion() +
  (o.changed || [])
    .map((i) =>
      path(
        RR(
          X0 - 26,
          T + [132, 214, 288, 362, 440][i],
          10,
          [50, 46, 46, 46, 34][i],
          5
        ),
        "#e2705a"
      )
    )
    .join("");
// ---- the ground: a thin grid in the same projection as everything that stands on it.
export const FLOOR = 290,
  CELL = 112;
/** `win` is the part of the scene that shows [left, top, right, bottom]: every line is cut to it. */
export const grid = (
  c = "#ffffff",
  o = 0.7,
  w = 1.8,
  win = [-3000, -1100, 1800, 1100]
) => {
  let d = "";
  const [l, t, r, b] = win;
  const cut = ([x, y], [dx, dy]) => {
    let a = -1e9,
      z = 1e9;
    for (const [p, v, lo, hi] of [
      [x, dx, l, r],
      [y, dy, t, b],
    ]) {
      const m = (lo - p) / v,
        n = (hi - p) / v;
      a = Math.max(a, Math.min(m, n));
      z = Math.min(z, Math.max(m, n));
    }
    if (a < z)
      d += `M${f(x + dx * a)} ${f(y + dy * a)}L${f(x + dx * z)} ${f(y + dy * z)}`;
  };
  for (let k = -60; k <= 60; k++) {
    cut(P(0, FLOOR, k * CELL), AX.u);
    cut(P(k * CELL, FLOOR, 0), AX.w);
  }
  return `<path d="${d}" fill="none" stroke="${c}" stroke-opacity="${o}" stroke-width="${w}"/>`;
};
/** The low plate a manuscript stands on. Its edges run along the grid. */
export function plate({
  u = 2 * CELL,
  w0 = -2 * CELL,
  w1 = CELL,
  h = 30,
} = {}) {
  const a = FLOOR - h;
  return (
    path(
      poly([
        [-u, a, w0],
        [-u, a, w1 + 2],
        [-u, FLOOR, w1 + 2],
        [-u, FLOOR, w0],
      ]),
      lin(
        [-u, a, w0],
        [-u, a, w1],
        [
          [0, "#33806d"],
          [1, "#1f4a49"],
        ]
      )
    ) +
    path(
      poly([
        [-u, a, w0],
        [u, a, w0],
        [u, a, w1 + 2],
        [-u, a, w1 + 2],
      ]),
      lin(
        [-u, a, w1],
        [u, a, w0],
        [
          [0, "#eafff5"],
          [1, "#8ff0c6"],
        ]
      )
    ) +
    path(
      poly([
        [-u, a, w1],
        [u, a, w1],
        [u, FLOOR, w1],
        [-u, FLOOR, w1],
      ]),
      lin(
        [-u, a, w1],
        [u, a, w1],
        [
          [0, "#7fd9b8"],
          [1, "#4c9a84"],
        ]
      )
    )
  );
}
/** Where something at (u, w) touches the ground: its soft shadow. */
export const ground = (id, u, w, a = 2.1, b = 0.2, o = 1, v = FLOOR) => {
  const [x, y] = P(u, v, w);
  return o < 0.02
    ? ""
    : `<g transform="translate(${f(x)} ${f(y)}) rotate(-15) scale(${a} ${b})" opacity="${o.toFixed(2)}"><circle r="100" fill="url(#${id})"/></g>`;
};
