// Scenes about the people on a project: roles, approvals, versions and comments.
import * as K from "./kit.mjs";
import {
  CLOCK,
  settle,
  grow,
  mix,
  pop,
  scene,
  dot,
  box,
  W,
  DARK,
  BODY,
  HEAD,
  KEY,
  EYE,
  rowsOf,
  thread,
  onPage,
} from "./parts.mjs";
/** The page starts to leave and has to wait. One approval of the whole page, and it goes. */
export const approval = (at, id = "ap", ink = "#000000", win) =>
  scene(id, at, ink, win, ({ put, gr }) => {
    gr(0, -40, 3.1, 0.42);
    put(K.plate(), 0, 0, 0);
    const out = grow(at, 2.35, 1.2),
      wait = Math.sin(Math.PI * grow(at, 0.45, 0.95, (x) => x)),
      w = -60 + 34 * wait + 210 * out,
      v = -26 * Math.sin(Math.PI * out);
    if (out > 0.05) gr(0, w, 1.8, 0.18, out);
    put(K.pageFull(), 0, v, w);
    const land = grow(at, 1.5, 0.45);
    put(
      K.chip("coral", K.CHECK),
      mix(330, 176, land),
      v + mix(60, 196, land),
      w + mix(330, 46, land),
      mix(2.3, 1.55, land),
      mix(24, -6, land),
      Math.min(1, land * 4)
    );
  });
/** One board: every project, its figure and how far along it is. */
export const dashboard = (at, id = "da", ink = "#000000", win) =>
  scene(id, at, ink, win, ({ xy, sh }) => {
    const e = grow(at, 0, 1, settle),
      x = mix(500, 0, e);
    sh(x + 20, 350, 3.1, 0.24, e);
    let s =
      K.slab({ w: 660, h: 560, r: 30, d: 30, ...K.LOOK.paper }) +
      K.line([-280, -222], [-90, -222], "#0d0c12", 16);
    [
      ["bars", "#7fd9b8", 0.9],
      ["forest", "#2f7565", 0.62],
      ["down", "#c9c0fb", 0.4],
      ["bars", "#ffc3ae", 0.2],
    ].forEach(([k, c, done], i) => {
      const y = -172 + i * 110,
        g = grow(at, 0.45 + i * 0.18, 0.6, settle),
        f = grow(at, 0.8 + i * 0.2, 1.1);
      if (g <= 0.01) return;
      const [cx, cy] = K.P(-232, y + 46);
      s +=
        `<g opacity="${g.toFixed(2)}">` +
        box(-290, y - 2, 580, 96, 18, "#ece8ff") +
        box(-272, y + 8, 80, 76, 14, c) +
        `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})">${K.glyph[k](24, k === "forest" ? "#f08a72" : k === "down" ? "#5a4bb0" : i === 3 ? "#a8412f" : "#e2705a", c === "#2f7565" ? W : "#0d0c12")}</g>` +
        K.line(
          [-164, y + 28],
          [-164 + [230, 180, 250, 200][i], y + 28],
          "#0d0c12",
          10
        ) +
        K.line([-164, y + 64], [256, y + 64], "#cfc8f5", 12) +
        (f > 0.02
          ? K.line(
              [-164, y + 64],
              [-164 + 420 * done * f, y + 64],
              i === 0 ? "#2f7565" : "#6a5bd6",
              12
            )
          : "") +
        "</g>";
    });
    xy(s, x, 0, 1, 0, Math.min(1, e * 3));
  });
/** Four people take their places round a project, each with a part of their own. */
export const roles = (at, id = "ro", ink = "#faf9f5", win) =>
  scene(id, at, ink, win, ({ put, xy, sh }) => {
    const [px, py] = K.P(0, 0);
    sh(px + 20, py + 215, 1.5, 0.16);
    xy(K.pageFull(), px, py, 0.72);
    [
      ["coral", KEY, -330, -150, W],
      ["mint", K.PEN.replaceAll(W, DARK), 262, -160, DARK],
      ["forest", K.CHECK, -330, 180, W],
      ["violet", EYE, 262, 170, W],
    ].forEach(([look, icon, u, v, c], i) => {
      const e = grow(at, 0.25 + i * 0.28, 0.9, settle),
        [x, y] = K.P(mix(u * 2.3, u, e), mix(v * 2, v, e), 60),
        k = Math.min(1, e * 3);
      sh(x + 4, y + 128, 0.85, 0.12, k * 0.8);
      xy(
        K.slab({ w: 176, h: 200, r: 30, d: 28, ...K.LOOK[look] }) +
          `<g transform="scale(2)">${HEAD(c)}</g>`,
        x,
        y,
        1,
        0,
        k
      );
      const [a, b] = K.P(70, 82, 16);
      xy(
        K.slab({
          w: 84,
          h: 84,
          r: 20,
          d: 16,
          ...K.LOOK[look === "forest" ? "mint" : "forest"],
        }) +
          `<g transform="scale(.8)">${look === "forest" ? icon.replaceAll(W, DARK) : icon.replaceAll(DARK, W)}</g>`,
        x + a,
        y + b,
        pop(at, 1.25 + i * 0.22)
      );
    });
  });
/** Two versions of one passage; the writer picks the one that stays. */
export const proposal = (at, id = "pr", ink = "#faf9f5", win) =>
  scene(id, at, ink, win, ({ xy, put, sh }) => {
    const z = 1.05;
    sh(20, 310, 2, 0.2);
    const pick = grow(at, 2.3, 0.8);
    xy(
      K.page() +
        K.titleLines() +
        K.abstract() +
        box(-170, -52, 340, 126, 16, "#e4deff") +
        (pick > 0.96
          ? K.write(
              rowsOf([290, 274, 300, 190], -150, -28, 26),
              1,
              "#0d0c12",
              9
            )
          : "") +
        K.discussion(1, false, 2),
      0,
      0,
      z
    );
    const card = (look, c) =>
      K.slab({ w: 390, h: 170, r: 26, d: 24, ...K.LOOK[look] }) +
      K.write(rowsOf([310, 286, 320, 200], -158, -46, 30), 1, c, 10);
    const a = grow(at, 0.3, 0.8, settle),
      b = grow(at, 0.6, 0.8, settle),
      lost = grow(at, 2.2, 0.6),
      A = K.P(mix(500, 104, a), -168, 120),
      B0 = K.P(mix(-620, -60, b), 150, 150),
      B1 = K.P(0, 11, 20),
      B = [mix(B0[0], B1[0], pick), mix(B0[1], B1[1], pick)];
    xy(
      card("coral", "#7c2a22"),
      A[0] + lost * 260,
      A[1] - lost * 70,
      1,
      0,
      Math.min(1, a * 3) * (1 - lost)
    );
    if (pick < 0.97)
      xy(
        card("mint", DARK),
        B[0],
        B[1],
        mix(1, 0.86, pick),
        0,
        Math.min(1, b * 3) * (pick > 0.8 ? (1 - pick) * 5 : 1)
      );
    const c = K.P(150, 60, 150);
    xy(
      K.chip("forest", K.CHECK),
      mix(B[0] + c[0] * 0.55 + 44, K.P(178, 30, 40)[0] * z, pick),
      mix(B[1] - 80, K.P(178, 30, 40)[1] * z, pick),
      1.3 * pop(at, 1.55),
      -6
    );
  });
/** Every version of the page stays, standing in line behind the one being written. */
export const trail = (at, id = "tr", ink = "#faf9f5", win) =>
  scene(id, at, ink, win, ({ put, gr, xy }) => {
    const V = [
        ["mint", -285],
        ["violet", -155],
        ["cream", -25],
      ],
      n = V.length;
    V.forEach(([look, w], i) => {
      const e = grow(at, 0.35 + i * 0.62, 0.8),
        W0 = mix(120, w, e);
      if (e <= 0) return;
      gr(0, W0, 1.8, 0.18, e);
      put(
        K.slab(K.LOOK[look]) +
          K.line([-150, -186], [64, -186], "#0d0c12", 13) +
          K.write(
            rowsOf(
              [
                306,
                290,
                212,
                0,
                300,
                280,
                ...(i > 0 ? [0, 296, 250] : []),
                ...(i > 1 ? [0, 304, 286, 210] : []),
              ],
              -150,
              -128,
              26
            ),
            1,
            look === "mint"
              ? "#2f7565"
              : look === "violet"
                ? "#5a4bb0"
                : "#b4553f",
            8
          ),
        0,
        0,
        W0
      );
      const [x, y] = K.P(-196, -206, W0 + 12);
      xy(
        K.slab({ w: 62, h: 62, r: 16, d: 14, ...K.LOOK.forest }) +
          `<g transform="scale(.74)">${CLOCK}</g>`,
        x,
        y,
        pop(at, 0.95 + i * 0.62)
      );
    });
    gr(0, 120, 1.8, 0.18);
    const k = grow(at, 0.1, 2.3, (x) => x);
    put(
      K.page() +
        K.titleLines() +
        K.abstract(Math.min(1, k * 3)) +
        ["bars", "forest", "down"]
          .map((g, i) =>
            K.result(i, g, Math.min(1, Math.max(0, k * 4 - 1 - i)))
          )
          .join("") +
        K.discussion(grow(at, 2.3, 0.5)),
      0,
      0,
      120
    );
    const [x, y] = K.P(
      -30 + 70 * Math.sin(at * 2.4) * (1 - grow(at, 2.4, 0.4)),
      mix(-110, 210, k),
      128
    );
    xy(K.chip("coral", K.PEN), x + 90, y + 30, 1.25 * pop(at, 0.1), -8);
  });
/** Who approved what, kept in one list. */
export const record = (at, id = "re", ink = "#000000", win) =>
  scene(id, at, ink, win, ({ xy, sh }) => {
    const z = 1.3;
    sh(20, 378, 2.4, 0.22);
    const look = ["coral", "violet", "forest", "cream"];
    let s =
      K.slab(K.LOOK.paper) + K.line([-150, -190], [70, -190], "#0d0c12", 14);
    for (let i = 0; i < 4; i++) {
      const y = -146 + i * 94,
        g = grow(at, 0.25 + i * 0.55, 0.4, settle);
      if (g <= 0.01) {
        continue;
      }
      const [a, b] = K.P(-124, y + 39);
      s +=
        `<g opacity="${g.toFixed(2)}">` +
        box(-168, y, 336, 80, 16, "#ece8ff") +
        box(
          -156,
          y + 9,
          64,
          62,
          16,
          ["#e2705a", "#6a5bd6", "#2f7565", "#f3b592"][i]
        ) +
        `<g transform="translate(${a.toFixed(1)} ${b.toFixed(1)}) scale(.92)">${HEAD(i === 3 ? "#7c2a22" : W)}</g>` +
        K.write(
          [
            [-70, y + 28, [130, 108, 140, 118][i], "#0d0c12"],
            [-70, y + 54, [92, 120, 80, 104][i]],
          ],
          g,
          BODY,
          9
        ) +
        "</g>";
    }
    xy(s, 0, 0, z);
    for (let i = 0; i < 4; i++) {
      const [x, y] = K.P(140, -106 + i * 94, 14);
      xy(
        K.slab({ w: 74, h: 66, r: 18, d: 18, ...K.LOOK.mint }) +
          `<g transform="scale(.74)">${K.CHECK.replaceAll(W, DARK)}</g>`,
        x * z,
        y * z,
        1.2 * pop(at, 0.6 + i * 0.55)
      );
    }
  });
/** Each comment holds on to the change that answers it. */
export const comments = (at, id = "co", ink = "#000000", win) =>
  scene(id, at, ink, win, ({ xy, sh }) => {
    const p = [-150, 40],
      z = 1.12;
    sh(p[0] + 20, p[1] + 322, 2.1, 0.2);
    const on = (i) => at > 1.05 + i * 0.75;
    xy(
      K.pageFull({ changed: [0, 2, 4].filter((_, i) => on(i)) }),
      p[0],
      p[1],
      z
    );
    [
      [-200, -104, "coral"],
      [-20, 72, "violet"],
      [160, 210, "mint"],
    ].forEach(([bv, v, look], i) => {
      const e = grow(at, 0.2 + i * 0.75, 0.7, settle),
        [x, y] = K.P(300, bv, 0),
        X = mix(900, x, e) + 20,
        Y = y + 66,
        to = onPage(z, ...p, 172, v);
      if (e <= 0) return;
      xy(
        thread(
          [X - 78, Y + 18],
          to,
          grow(at, 0.8 + i * 0.75, 0.45),
          ink === "#000000" ? "#6a5bd6" : "#6fcaa6"
        ),
        0,
        0
      );
      xy(
        dot(
          0,
          0,
          11 * grow(at, 1.15 + i * 0.75, 0.2),
          ink === "#000000" ? "#6a5bd6" : "#6fcaa6"
        ),
        to[0],
        to[1]
      );
      const c = look === "mint" ? DARK : W;
      xy(
        K.slab({ w: 196, h: 130, r: 28, d: 26, ...K.LOOK[look] }) +
          K.line([-64, -26], [64, -26], c, 11) +
          K.line([-64, 2], [44, 2], c, 11) +
          K.line([-64, 30], [6, 30], c, 11),
        X,
        Y,
        1,
        0,
        Math.min(1, e * 3)
      );
    });
  });
