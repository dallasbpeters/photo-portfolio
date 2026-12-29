// Scenes about a study coming in: tables, plans, papers, and the page they turn into.
import * as K from "./kit.mjs";
import {
  settle,
  grow,
  mix,
  pop,
  scene,
  dot,
  box,
  W,
  DARK,
  LENS,
  UP,
  article,
} from "./parts.mjs";
/** Loose sheets find their order on the plate and line up behind one page. */
export const gather = (at, id = "ga", ink = "#000000", win) =>
  scene(id, at, ink, win, ({ put, gr }) => {
    gr(0, -40, 3.1, 0.42);
    put(K.plate(), 0, 0, 0);
    [
      ["bars", -310, -190, 0.56, -12],
      ["curve", 10, -330, 0.56, 10],
      ["forest", 330, -150, 0.58, -9],
      ["table", 250, 170, 0.56, 12],
    ].forEach(([k, u, v, s, r], i) => {
      const e = grow(at, 0.1 + i * 0.15, 1.3);
      put(
        k === "table" ? K.sheet.table() : K.sheet[k](),
        mix(u, 0, e),
        mix(v, 0, e),
        mix(-60, -190 + i * 42, e),
        mix(s, 1, e),
        mix(r, 0, e)
      );
    });
    const p = grow(at, 0.7, 1.1);
    put(
      K.page() +
        K.titleLines(grow(at, 1.15, 0.5)) +
        K.abstract(grow(at, 1.3, 0.7)) +
        K.result(0, "bars", grow(at, 1.5, 0.7)) +
        K.result(1, "forest", grow(at, 1.65, 0.7)) +
        K.result(2, "down", grow(at, 1.8, 0.7)) +
        K.discussion(grow(at, 1.95, 0.6)),
      0,
      0,
      mix(560, -10, p),
      1,
      0,
      Math.min(1, p * 3)
    );
    put(K.chip("coral", K.CHECK), 178, 214, 50, 1.25 * pop(at, 2.3), -6);
  });
/** The study's own tables and figures, one behind the other, each as it was uploaded. */
export const untouched = (at, id = "un", ink = "#faf9f5", win) =>
  scene(id, at, ink, win, ({ put, gr }) => {
    [
      ["bars", -345],
      ["curve", -35],
      ["table", 275],
    ].forEach(([k, w], i) => {
      const e = grow(at, -0.75 + i * 0.55, 1.15),
        W = mix(1500, w, e);
      gr(0, W, 1.8, 0.18, e);
      put(k === "table" ? K.sheet.table() : K.sheet[k](), 0, 0, W);
    });
  });
/** The empty page fills one section at a time. */
export const fill = (at, id = "fi", ink = "#000000", win) =>
  scene(id, at, ink, win, ({ put, xy, gr }) => {
    gr(0, -40, 3.1, 0.42);
    put(K.plate(), 0, 0, 0);
    const G = ["bars", "forest", "down"],
      T = ["bars", "forest", "down"],
      s = [0.35, 0.8, 1.25];
    put(
      K.page() +
        K.titleLines(grow(at, 0.05, 0.5)) +
        [0, 1, 2].map((i) => (at < s[i] + 0.75 ? K.slotBox(i) : "")).join("") +
        G.map((k, i) => K.result(i, k, grow(at, s[i] + 0.65, 0.6))).join("") +
        K.abstract(grow(at, 2.05, 0.5)) +
        K.discussion(grow(at, 2.2, 0.6)),
      0,
      0,
      -10
    );
    G.forEach((k, i) => {
      const e = grow(at, s[i], 0.75),
        o = 1 - grow(at, s[i] + 0.62, 0.15, (x) => x),
        a = K.P([-330, 330, -330][i], [-130, 30, 230][i], 120),
        b = K.P(-120, -14 + i * 74, 0);
      if (e > 0)
        xy(
          K.tile(T[i]),
          mix(a[0], b[0], e),
          mix(a[1], b[1], e),
          mix(0.95, 0.3, e),
          0,
          o * Math.min(1, e * 8 + 0.15)
        );
    });
    put(K.chip("coral", K.CHECK), 178, 214, 50, 1.25 * pop(at, 2.65), -6);
  });
/** Two files come down onto the plate, just as they are. */
export const upload = (at, id = "up", ink = "#faf9f5", win) =>
  scene(id, at, ink, win, ({ put, gr }) => {
    gr(0, -40, 3.1, 0.42);
    put(K.plate(), 0, 0, 0);
    [
      [() => K.sheet.curve(), -205, 0.15],
      [() => K.sheet.table(), 70, 0.55],
    ].forEach(([art, w, s]) => {
      const e = grow(at, s, 1, settle);
      put(
        art(),
        0,
        mix(-900, 8, e),
        w,
        1,
        0,
        Math.min(1, Math.max(0, e * 5 - 2.2))
      );
    });
    put(
      K.chip("mint", UP.replaceAll(W, DARK)),
      -190,
      190,
      110,
      1.35 * pop(at, 1.5),
      -6
    );
  });
/** A row of papers; the ones that match a finding step out of it. */
export const literature = (at, id = "li", ink = "#faf9f5", win) =>
  scene(id, at, ink, win, ({ xy, put, sh }) => {
    const n = 7,
      hit = { 1: 0, 3: 1, 5: 2 },
      looks = ["violet", "mint", "cream"];
    for (let i = 0; i < n; i++) {
      const e = grow(at, 0.05 + i * 0.07, 0.8, settle),
        w = mix(1100, -330 + i * 110, e),
        [x, y] = K.P(0, 40, w),
        up =
          hit[i] === undefined
            ? 0
            : grow(at, 1.35 + hit[i] * 0.45, 0.7, settle);
      sh(x, y + 215, 1.4, 0.14, e * 0.8);
      xy(
        up > 0.05
          ? article(
              looks[hit[i]],
              hit[i] === 1 ? DARK : "#0d0c12",
              hit[i] === 0 ? "#5a4bb0" : hit[i] === 1 ? "#2f7565" : "#b4553f"
            )
          : article("paper", "#a9a2d2", "#c9c3ea"),
        x,
        y - up * 150,
        0.72,
        0,
        Math.min(1, e * 5)
      );
    }
    const go = grow(at, 1.05, 1.75, (x) => x),
      [lx, ly] = K.P(-70, 250, mix(-330, 330, go));
    xy(K.chip("forest", LENS()), lx, ly, 1.4 * pop(at, 0.75), -6);
  });
/** The protocol and the tables stand behind, and the draft starts from them. */
export const plan = (at, id = "pl", ink = "#000000", win) =>
  scene(id, at, ink, win, ({ put, gr }) => {
    const F = [
      [
        () => K.checklist(6, Math.floor(grow(at, 0.9, 1.2, (x) => x) * 6)),
        -330,
        0.05,
      ],
      [() => K.sheet.table(), -40, 0.3],
    ];
    F.forEach(([a, w, s]) => {
      const e = grow(at, s, 1.1);
      gr(0, mix(1500, w, e), 1.8, 0.18, e);
      put(a(), 0, 0, mix(1500, w, e));
    });
    const e = grow(at, 0.7, 1.1);
    gr(0, mix(900, 260, e), 1.8, 0.18, e);
    put(
      K.page() +
        K.titleLines(grow(at, 1.5, 0.5)) +
        K.abstract(grow(at, 1.7, 0.6)) +
        ["bars", "forest", "down"]
          .map((k, i) => K.result(i, k, grow(at, 1.9 + i * 0.25, 0.6)))
          .join("") +
        K.discussion(grow(at, 2.7, 0.6)),
      0,
      0,
      mix(900, 260, e),
      1,
      0,
      Math.min(1, e * 3)
    );
  });
/** The tables stand together and the lock closes in front of them. */
export const vault = (at, id = "va", ink = "#000000", win) =>
  scene(id, at, ink, win, ({ put, xy, gr }) => {
    gr(0, -40, 3.1, 0.42);
    put(K.plate(), 0, 0, 0);
    [
      ["forest", -170],
      ["curve", -110],
      ["table", -50],
    ].forEach(([k, w], i) => {
      const e = grow(at, 0.05 + i * 0.18, 1);
      put(
        k === "table" ? K.sheet.table() : K.sheet[k](),
        0,
        0,
        mix(1300, w, e),
        1,
        0,
        Math.min(1, e * 3)
      );
    });
    const e = grow(at, 0.8, 0.7, settle),
      shut = grow(at, 1.65, 0.28),
      [x, y] = K.P(0, 58, mix(420, 90, e)),
      z = 1.12,
      U = -44 * (1 - shut);
    const bow = [
      [-50, -30],
      ...Array.from({ length: 13 }, (_, i) => {
        const t = Math.PI * (1 + i / 12);
        return [50 * Math.cos(t), -98 + 50 * Math.sin(t)];
      }),
      [50, shut < 1 ? -62 : -30],
    ].map(([u, v]) => [u, v + U]);
    xy(
      K.pline(bow, DARK, 22) +
        K.slab({ w: 190, h: 156, r: 30, d: 54, ...K.LOOK.coral }) +
        dot(0, -10, 17, W) +
        box(-7, -6, 14, 42, 7, W),
      x,
      y,
      z * (1 + 0.05 * Math.sin(Math.PI * grow(at, 1.88, 0.3, (q) => q))),
      0,
      Math.min(1, e * 2)
    );
  });
