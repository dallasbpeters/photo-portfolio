// Scenes about checking: where a section came from, and who or what wrote it.
import * as K from "./kit.mjs";
import {
  settle,
  grow,
  mix,
  pop,
  scene,
  box,
  W,
  BODY,
  LENS,
  DOWN,
  article,
  thread,
  onPage,
} from "./parts.mjs";
/** A section of the page leads back to its table. */
export const source = (at, id = "so", ink = "#faf9f5", win) =>
  scene(id, at, ink, win, ({ xy, sh }) => {
    const a = grow(at, 0.1, 1.1),
      b = grow(at, 0.35, 1.2),
      m = grow(at, 1.5, 0.5, settle),
      t = grow(at, 1.8, 0.8),
      hot = at > 2.35;
    const p = [mix(-40, -222, a), mix(10, 92, a)],
      q = [mix(-40, 178, b), mix(10, -62, b)],
      z = 1.02;
    sh(p[0] + 20, p[1] + 290, 1.9, 0.18);
    sh(q[0] + 20, q[1] + 290, 1.9, 0.18, b);
    xy(K.sheet.table(hot ? 2 : -1), q[0], q[1], z);
    xy(K.pageFull(m > 0.5 ? { mark: 1 } : {}), p[0], p[1], z);
    const A = K.P(156, -250 + 236 + 74),
      B = K.P(-174, -250 + 238),
      x = [p[0] + A[0] * z, p[1] + A[1] * z],
      y = [q[0] + B[0] * z, q[1] + B[1] * z],
      cv = (k) => {
        const P = [x, [x[0] + 45, x[1] - 10], [y[0] - 45, y[1] + 20], y],
          u = 1 - k;
        return [0, 1].map(
          (i) =>
            u * u * u * P[0][i] +
            3 * u * u * k * P[1][i] +
            3 * u * k * k * P[2][i] +
            k * k * k * P[3][i]
        );
      };
    if (t > 0.01)
      xy(
        `<path d="M${Array.from({ length: 25 }, (_, i) =>
          cv((t * i) / 24)
            .map((n) => n.toFixed(1))
            .join(" ")
        ).join(
          "L"
        )}" fill="none" stroke="#6fcaa6" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`,
        0,
        0
      );
  });
/** Text carries a label until a person goes over it. */
export const person = (at, id = "pe", ink = "#000000", win) =>
  scene(id, at, ink, win, ({ xy, sh }) => {
    const L = -200,
      T = -250,
      n = 12,
      sweep = grow(at, 0.9, 2.2, (x) => x),
      z = 1.32,
      [X, Y] = [0, 0];
    sh(16, 376, 2.4, 0.22);
    const rows = Array.from({ length: n }, (_, i) => [
      L + 44,
      T + 152 + i * 24,
      [306, 290, 300, 212, 0, 308, 292, 300, 284, 304, 176, 0][i],
    ]);
    let text = "",
      tip = null;
    const live = rows.filter((r) => r[2]);
    live.forEach(([x, y, len], i) => {
      const k = Math.min(1, Math.max(0, sweep * live.length - i));
      text += K.line([x, y], [x + len, y], "#a79bf0", 9);
      if (k > 0) {
        text += K.line([x, y], [x + len * k, y], "#0d0c12", 9);
        tip = [x + len * k, y];
      }
    });
    const gone = grow(at, 3.05, 0.4),
      tag = pop(at, 0.25) * (1 - gone),
      box = `<path d="${K.RR(L + 26, T + 130, 348, 284, 16)}" fill="#dcd6ff"/>`;
    xy(
      K.page() +
        K.titleLines() +
        `<g opacity="${(Math.min(1, at * 3) * (1 - gone)).toFixed(2)}">${box}</g>` +
        text,
      X,
      Y,
      z
    );
    const [tx, ty] = K.P(-L - 26, T + 134);
    xy(
      K.chip(
        "violet",
        K.pline(
          [
            [-6, -24],
            [22, -24],
            [22, 4],
            [0, 26],
            [-26, 0],
            [-6, -24],
          ],
          "#ffffff",
          7
        ) + K.line([10, -12], [10, -12], "#ffffff", 10)
      ),
      tx * z,
      ty * z,
      1.15 * Math.max(0, tag),
      6
    );
    const at0 = tip || [L + 44, T + 152],
      [px, py] = K.P(...at0),
      inn = grow(at, 0.35, 0.6);
    xy(
      K.chip("mint", K.PEN.replaceAll("#ffffff", "#17343c")),
      mix(330, px * z + 34, inn),
      mix(330, py * z + 40, inn),
      1.35,
      -8,
      inn
    );
  });
/** Someone asks about a claim, and the table it came from slides out from behind. */
export const claim = (at, id = "cl", ink = "#000000", win) =>
  scene(id, at, ink, win, ({ xy, sh }) => {
    const b = grow(at, 1.35, 1.05),
      p = [mix(-10, -162, b), mix(20, 82, b)],
      q = [mix(-10, 196, b), mix(20, -78, b)],
      z = 0.96;
    sh(p[0] + 20, p[1] + 282, 1.9, 0.18);
    sh(q[0] + 20, q[1] + 282, 1.9, 0.18, b);
    xy(K.sheet.table(at > 2.35 ? 2 : -1), q[0], q[1], z, 0, Math.min(1, b * 4));
    xy(K.pageFull(at > 0.5 ? { mark: 1 } : {}), p[0], p[1], z);
    xy(
      thread(
        onPage(z, ...p, 156, 60),
        onPage(z, ...q, -174, -12),
        grow(at, 1.95, 0.6),
        "#e2705a"
      ),
      0,
      0
    );
    const [x, y] = onPage(z, ...p, -232, 70);
    xy(K.chip("coral", K.ASK), x, y, 1.4 * pop(at, 0.45), -6);
  });
/** Each search is added to the record, one line under the other. */
export const searchlog = (at, id = "se", ink = "#000000", win) =>
  scene(id, at, ink, win, ({ xy, sh }) => {
    const z = 1.3;
    sh(20, 378, 2.4, 0.22);
    let s =
      K.slab({ ...K.LOOK.paper }) +
      K.line([-150, -196], [40, -196], "#0d0c12", 14);
    const n = 5,
      s0 = 0.35,
      st = 0.5;
    for (let i = 0; i < n; i++) {
      const y = -154 + i * 76,
        g = grow(at, s0 + i * st, 0.35, settle),
        p = grow(at, s0 + 0.1 + i * st, 0.45);
      if (g <= 0.01) continue;
      const [a, b] = K.P(-136, y + 31);
      s +=
        `<g opacity="${g.toFixed(2)}">` +
        box(-166, y - 2, 332, 66, 13, i % 2 ? "#ece8ff" : "#e2dcff") +
        box(
          -160,
          y + 6,
          50,
          50,
          11,
          ["#e2705a", "#6a5bd6", "#2f7565", "#e2705a", "#6a5bd6"][i]
        ) +
        `<g transform="translate(${a.toFixed(1)} ${b.toFixed(1)}) scale(.52)">${LENS()}</g>` +
        K.write(
          [
            [-94, y + 22, [210, 170, 226, 190, 204][i], "#0d0c12"],
            [-94, y + 44, [130, 166, 110, 150, 96][i]],
          ],
          p,
          BODY,
          8
        ) +
        "</g>";
    }
    xy(s, 0, 0, z);
    const k = Math.min(n - 1, Math.max(0, (at - s0) / st)),
      [x, y] = K.P(
        -196,
        -120 + Math.floor(k) * 76 + 76 * grow(k - Math.floor(k), 0.6, 0.4)
      );
    xy(K.chip("forest", LENS()), x * z, y * z, 1.45 * pop(at, 0.15), -6);
  });
/** The numbers walk across from the table into the draft. */
export const carry = (at, id = "ca", ink = "#000000", win) =>
  scene(id, at, ink, win, ({ xy, sh }) => {
    const a = grow(at, 0, 0.9),
      q = [mix(0, 206, a), mix(0, -74, a)],
      p = [mix(0, -196, a), mix(0, 84, a)],
      z = 0.98;
    sh(p[0] + 20, p[1] + 282, 1.9, 0.18, a);
    sh(q[0] + 20, q[1] + 282, 1.9, 0.18);
    xy(K.sheet.table(), q[0], q[1], z);
    const go = (i) => grow(at, 0.8 + i * 0.42, 0.8),
      land = (i) => grow(at, 1.5 + i * 0.42, 0.6);
    xy(
      K.page() +
        K.titleLines() +
        K.abstract(grow(at, 2.7, 0.5)) +
        [0, 1, 2]
          .map(
            (i) =>
              (land(i) < 0.05 ? K.slotBox(i) : "") +
              K.result(i, ["bars", "forest", "down"][i], land(i))
          )
          .join("") +
        K.discussion(grow(at, 2.85, 0.5)),
      p[0],
      p[1],
      z
    );
    [0, 1, 2].forEach((i) => {
      const e = go(i);
      if (e <= 0 || e >= 1) return;
      const A = onPage(z, ...q, 0, -62 + i * 50 * 1),
        B = onPage(z, ...p, 0, 16 + i * 74);
      xy(
        box(-166, -26, 332, 52, 12, "#2f7565") +
          K.line([-136, 0], [-60, 0], W, 9) +
          K.line([-6, 0], [46, 0], W, 9) +
          K.line([96, 0], [140, 0], W, 9),
        mix(A[0], B[0], e),
        mix(A[1], B[1], e) - 60 * Math.sin(Math.PI * e),
        z,
        0,
        Math.min(1, (1 - e) * 6)
      );
    });
  });
/** A check runs down the table and ticks each row. */
export const checks = (at, id = "ch", ink = "#000000", win) =>
  scene(id, at, ink, win, ({ xy, sh }) => {
    const z = 1.32,
      k = grow(at, 0.45, 2.4, (x) => x) * 7,
      hot = Math.min(6, Math.floor(k));
    sh(20, 382, 2.4, 0.22);
    xy(K.sheet.table(at > 0.45 && k < 7 ? hot : -1), 0, 0, z);
    for (let i = 0; i < 7; i++) {
      const t = pop(at, 0.45 + ((i + 0.75) * 2.4) / 7);
      const [x, y] = K.P(196, -112 + i * 50, 14);
      xy(
        K.slab({ w: 62, h: 46, r: 14, d: 16, ...K.LOOK.forest }) +
          `<g transform="scale(.62)">${K.CHECK}</g>`,
        x * z,
        y * z,
        1.12 * t
      );
    }
  });
/** Two papers: one was fetched, one was added by hand, and each says so. */
export const fulltext = (at, id = "fu", ink = "#faf9f5", win) =>
  scene(id, at, ink, win, ({ xy, sh }) => {
    const z = 0.98,
      a = grow(at, 0.05, 1),
      b = grow(at, 0.3, 1),
      q = [mix(900, 204, a), mix(-330, -82, a)],
      p = [mix(-900, -196, b), mix(420, 92, b)];
    if (a > 0.6) sh(q[0] + 20, q[1] + 282, 1.9, 0.18, a * 2.5 - 1.5);
    if (b > 0.6) sh(p[0] + 20, p[1] + 282, 1.9, 0.18, b * 2.5 - 1.5);
    xy(article("violet", "#0d0c12", "#5a4bb0", grow(at, 1, 1)), q[0], q[1], z);
    xy(
      article(
        "cream",
        "#0d0c12",
        "#b4553f",
        grow(at, 1.3, 1.5, (x) => x)
      ),
      p[0],
      p[1],
      z
    );
    const Q = onPage(z, ...q, -196, -196),
      S = onPage(z, ...p, -196, -196);
    xy(
      K.chip("forest", DOWN),
      Q[0] + 20,
      Q[1] + 10 + (1 - pop(at, 1.5)) * -60,
      1.4 * pop(at, 1.5),
      -6
    );
    xy(K.chip("coral", K.PEN), S[0] + 20, S[1] + 10, 1.4 * pop(at, 2), -6);
  });
