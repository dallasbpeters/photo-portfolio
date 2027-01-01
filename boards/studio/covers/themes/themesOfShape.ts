import type { Box } from "../../../creative/creativeModel";
import type { CoverTheme, ThemeLayout } from "./coverTheme";
import { PLAIN } from "./linework";
import { blockField, dealer, STUDIES, stepGrid } from "./studies";
import { lightOf, mix, type Tone } from "./themeColors";
import type { ThemeSheet } from "./themeSheet";

/** The themes that are one drawing, carried over the whole cover. */

const NO_PICTURE =
  "Flat geometric shapes in even steps, with clean edges. No people, objects or texture.";

const range = (count: number): number[] =>
  Array.from({ length: count }, (_, i) => i);

const small = (s: ThemeSheet) => s.face("body", 700, -0.025);

/** A box set in by the same amount all round. */
const inset = (box: Box, by: number): Box => ({
  height: box.height - by * 2,
  width: box.width - by * 2,
  x: box.x + by,
  y: box.y + by,
});

// ---- Studies: a small bold title over one geometric study.

const study = (s: ThemeSheet, box: Box, color = s.tone.words, turn = 0): void => {
  const pick = STUDIES[(s.ask.drawing + turn) % STUDIES.length];
  const size = {
    ...box,
    height: Math.round(box.height),
    width: Math.round(box.width),
  };
  s.path(size, pick?.draw(size.width, size.height) ?? "", color);
};

const studyPoster: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const side = s.wide
      ? s.h - s.m * 2
      : Math.min(s.w - s.m * 2, s.h * 0.62);
    const width = s.wide ? s.w - side - s.m * 3 : s.w - s.m * 2;
    const foot = s.title(
      { height: s.h * (s.wide ? 0.6 : 0.19), width: width * 0.86, x: s.m, y: s.m * 0.85 },
      { face: small(s), leading: 1.04, most: 0.074 }
    );
    s.label({ width, x: s.m, y: foot + s.m * 0.45 }, { face: s.face("body", 400), size: s.u * 0.028 });
    study(s, {
      height: s.wide ? side : s.w - s.m * 2 > side ? side : s.w - s.m * 2,
      width: s.wide ? side : s.w - s.m * 2,
      x: s.wide ? s.w - s.m - side : s.m,
      y: s.wide ? s.m : s.h - s.m - side,
    });
    s.logo(
      s.wide ? { foot: s.h - s.m, x: s.m } : { foot: s.m + s.u * 0.045, x: s.w - s.m },
      { align: s.wide ? "left" : "right", width: 0.15 }
    );
  },
  id: "poster",
  label: "A study under a title",
  picture: "none",
};

const studyEdge: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    study(s, s.all, s.tone.line);
    const box = {
      height: s.wide ? s.h * 0.5 : Math.max(s.h * 0.36, s.u * 0.45),
      width: s.w * (s.wide ? 0.42 : 0.66),
      x: 0,
      y: 0,
    };
    s.fill(box, s.tone.ground);
    const foot = s.title(
      { height: box.height * 0.62, width: box.width - s.m * 1.7, x: s.m, y: s.m * 0.85 },
      { face: small(s), leading: 1.04, most: 0.074 }
    );
    s.body({ width: box.width - s.m * 2, x: s.m, y: foot + s.m * 0.4 }, { size: s.u * 0.027 });
  },
  id: "edge",
  label: "A study to the edge",
  picture: "none",
};

const studyFour: ThemeLayout = {
  build: (s) => {
    const [w, h] = [s.w / 2, s.h / 2];
    const cells = [
      { tone: s.tone, x: 0, y: 0 },
      { tone: s.at(1), x: w, y: 0 },
      { tone: s.at(2), x: 0, y: h },
      { tone: s.at(3), x: w, y: h },
    ];
    const gap = s.m * 0.7;
    for (const [i, { tone, x, y }] of cells.entries()) {
      s.fill({ height: h, width: w, x, y }, tone.ground);
      if (i > 0 || s.bare) {
        study(s, inset({ height: h, width: w, x, y }, gap), tone.words, i);
      }
    }
    const foot = s.title(
      { height: h * 0.6, width: w - gap * 1.6, x: gap, y: gap * 0.9 },
      { face: small(s), leading: 1.05, most: 0.07 }
    );
    s.body({ width: w - gap * 2, x: gap, y: foot + gap * 0.5 }, { size: s.u * 0.024 });
  },
  id: "four",
  label: "Four squares",
  picture: "none",
};

// ---- Window: a framed panel of words beside a grid that steps.

/** The colors of a stepped grid, from the top down. */
const bandsOf = (s: ThemeSheet): string[] =>
  [s.at(3), s.at(1), s.at(2), s.at(4)]
    .map((tone) => tone.ground)
    .filter((color) => color !== s.ask.paper)
    .slice(0, 4);

const grid = (s: ThemeSheet, box: Box, cell: number, turn = 0): void => {
  const colors = bandsOf(s);
  const size = { ...box, height: Math.round(box.height), width: Math.round(box.width) };
  const made = stepGrid(size.width, size.height, {
    bands: colors.length,
    cell,
    seed: s.ask.drawing + turn,
  });
  for (const [i, d] of made.bands.entries()) {
    s.path(size, d, colors[i] ?? s.ask.ink);
  }
  s.path(size, made.lines, s.ask.ink, Math.max(1, s.u * 0.0016));
};

const outline = (s: ThemeSheet, box: Box, color: string): void => {
  s.rule(box.x, box.y, box.width, color);
  s.rule(box.x, box.y + box.height, box.width, color);
  s.rule(box.x, box.y, box.height, color, true);
  s.rule(box.x + box.width, box.y, box.height, color, true);
};

/** The frame round it all, with the three marks a window has. */
const windowFrame = (s: ThemeSheet, edge: number): Box => {
  const outer = inset(s.all, edge);
  const bar = s.u * 0.035;
  outline(s, outer, s.tone.words);
  s.rule(outer.x, outer.y + bar, outer.width, s.tone.words);
  for (const i of range(3)) {
    const mark = bar * 0.3;
    s.fill(
      { height: mark, width: mark, x: outer.x + bar * (0.45 + i * 0.55), y: outer.y + bar * 0.35 },
      s.tone.words
    );
  }
  const gap = s.u * 0.018;
  return {
    height: outer.height - bar - gap * 2,
    width: outer.width - gap * 2,
    x: outer.x + gap,
    y: outer.y + bar + gap,
  };
};

const windowed = (gridFirst: boolean): ThemeLayout => ({
  bare: (s) => {
    s.fill(s.all, s.tone.ground);
    grid(s, windowFrame(s, s.m), s.u / 15);
  },
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const room = windowFrame(s, s.m);
    const { ink, paper } = s.ask;
    const share = gridFirst ? 0.46 : 0.5;
    const words = s.wide
      ? { ...room, width: room.width * share, x: gridFirst ? room.x + room.width * (1 - share) : room.x }
      : { ...room, height: room.height * share, y: gridFirst ? room.y + room.height * (1 - share) : room.y };
    const rest = s.wide
      ? { ...room, width: room.width - words.width, x: gridFirst ? room.x : room.x + words.width }
      : { ...room, height: room.height - words.height, y: gridFirst ? room.y : room.y + words.height };
    s.fill(words, paper);
    grid(s, rest, s.u / 15);
    const pad = s.m * 0.7;
    const row = s.u * 0.13;
    const foot = words.y + words.height - row;
    s.title(
      { height: words.height - row - pad * 1.8, width: words.width - pad * 1.8, x: words.x + pad, y: words.y + pad * 0.7 },
      { color: ink, face: s.face("body", 400, -0.03), leading: 1.06, most: 0.094 }
    );
    s.rule(words.x, foot, words.width, ink);
    const first = s.u * 0.25;
    s.logo({ foot: foot + row * 0.66, x: words.x + first / 2 }, { align: "center", ground: paper, width: 0.16 });
    s.rule(words.x + first, foot, row, ink, true);
    s.label(
      { width: words.width - first - pad * 1.4, x: words.x + first + pad * 0.7, y: foot + row / 2 - s.smallSize * 0.66 },
      { align: "right", color: ink, upper: true }
    );
  },
  id: gridFirst ? "grid-first" : "words-first",
  label: gridFirst ? "Grid, then words" : "Words, then grid",
  picture: "none",
});

const windowPlain: ThemeLayout = {
  bare: (s) => {
    s.fill(s.all, s.tone.ground);
    grid(s, s.all, s.u / 16);
  },
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    grid(s, s.all, s.u / 16);
    const box = {
      height: s.wide ? s.h * 0.5 : Math.max(s.h * 0.36, s.u * 0.44),
      width: s.w * (s.wide ? 0.5 : 0.76),
      x: s.m,
      y: 0,
    };
    box.y = s.h - s.m - box.height;
    s.fill(box, s.ask.paper);
    outline(s, box, s.ask.ink);
    const pad = s.m * 0.7;
    s.title(
      { height: box.height * 0.64, width: box.width - pad * 1.8, x: box.x + pad, y: box.y + pad * 0.7 },
      { color: s.ask.ink, face: s.face("body", 400, -0.03), leading: 1.06, most: 0.084 }
    );
    s.logo({ foot: box.y + box.height - pad, x: box.x + pad }, { ground: s.ask.paper, width: 0.15 });
    s.label(
      { width: box.width * 0.55, x: box.x + box.width * 0.45 - pad, y: box.y + box.height - pad - s.smallSize * 1.2 },
      { align: "right", color: s.ask.ink, upper: true }
    );
  },
  id: "full-grid",
  label: "Words on the grid",
  picture: "none",
};

// ---- Blocks: a dense field of outlined blocks.

const field = (s: ThemeSheet, box: Box, across: number): void => {
  const size = { ...box, height: Math.round(box.height), width: Math.round(box.width) };
  const cell = size.width / across;
  const random = dealer(s.ask.drawing + 7);
  const [a, b, c] = [random() * 6, random() * 6, random() * 6];
  const wave = (i: number, j: number) =>
    Math.sin(i * 0.5 + a) + Math.sin(j * 0.36 + b) + Math.sin((i + j) * 0.27 + c);
  const speck = (i: number, j: number) =>
    dealer(Math.abs(i * 73 + j * 179 + s.ask.drawing * 31))();
  const { base } = s;
  // Mostly paper; the colors gather where the field is high, and in rows.
  const kinds = [
    { left: mix(base.paper, base.ink, 0.1), right: mix(base.paper, base.ink, 0.22), top: base.paper },
    { left: mix(base.main, base.ink, 0.28), right: base.ink, top: base.main },
    { left: mix(base.accent, base.ink, 0.22), right: base.ink, top: base.accent },
    { left: mix(base.second, base.ink, 0.3), right: base.ink, top: base.second },
  ];
  const made = blockField(size.width, size.height, {
    cell,
    kind: (i, j) => {
      const at = wave(i, j);
      const roll = speck(i, j);
      if (at > 1.15) {
        return roll < 0.72 ? 1 : 2;
      }
      if ((j + 40) % 7 === 0) {
        return roll < 0.8 ? 3 : 0;
      }
      return roll < 0.07 ? 2 : 0;
    },
    kinds: kinds.length,
    // Low ground between, tall where the field gathers.
    rise: (i, j) =>
      0.3 + Math.max(0, wave(i, j) + 1.1) ** 1.5 * 0.75 + speck(j, i) * 0.5,
  });
  for (const [i, kind] of kinds.entries()) {
    s.path(size, made.left[i] ?? "", kind.left);
    s.path(size, made.right[i] ?? "", kind.right);
    s.path(size, made.top[i] ?? "", kind.top);
  }
  s.path(size, made.edges, base.ink, Math.max(1, s.u * 0.0016));
};

const blocksFull: ThemeLayout = {
  bare: (s) => {
    s.fill(s.all, s.ask.paper);
    field(s, s.all, s.wide ? 30 : 19);
  },
  build: (s) => {
    s.fill(s.all, s.ask.paper);
    field(s, s.all, s.wide ? 30 : 19);
    const box = {
      height: s.h * (s.wide ? 0.6 : 0.36),
      width: s.w * (s.wide ? 0.44 : 0.72),
      x: 0,
      y: 0,
    };
    s.fill(box, s.tone.ground);
    s.title(
      { height: box.height - s.m * 2.9, width: box.width - s.m * 1.7, x: s.m, y: s.m * 0.8 },
      { face: s.face("body", 600, -0.04), leading: 1.03, most: 0.088 }
    );
    s.logo({ foot: box.height - s.m * 0.8, x: s.m }, { width: 0.17 });
  },
  id: "field",
  label: "A field of blocks",
  picture: "none",
};

const blocksHalf: ThemeLayout = {
  bare: (s) => {
    s.fill(s.all, s.tone.ground);
    field(s, inset(s.all, s.m), s.wide ? 26 : 16);
  },
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const box = s.wide
      ? { height: s.h, width: s.w * 0.56, x: s.w * 0.44, y: 0 }
      : { height: s.h * 0.6, width: s.w, x: 0, y: s.h * 0.4 };
    s.fill(box, s.ask.paper);
    field(s, box, s.wide ? 17 : 19);
    const width = s.wide ? box.x : s.w;
    const top = s.wide ? s.h : box.y;
    s.title(
      { height: top - s.m * 3, width: width - s.m * 2, x: s.m, y: s.m * 0.8 },
      { face: s.face("body", 600, -0.04), leading: 1.03, most: 0.108 }
    );
    s.logo({ foot: top - s.m * 0.8, x: s.m }, { width: 0.17 });
    s.label(
      { width: width * 0.5, x: width * 0.5 - s.m, y: top - s.m * 0.8 - s.smallSize * 1.2 },
      { align: "right" }
    );
  },
  id: "half",
  label: "Words over the field",
  picture: "none",
};

// ---- Slices: a run of color cut into steps.

/** The run of colors a slice shows: light in the middle, the brand outside. */
const glow = (s: ThemeSheet): string[] => {
  const { accent, main, paper, second } = s.base;
  const { ground } = s.tone;
  const outer = [main, second, accent].filter((color) => color !== ground);
  return [...outer.slice(0, 2), ground === accent ? paper : accent, paper];
};

type Profile = (t: number) => { at: number; tall: number };

/** How tall each slice is, and where its middle sits: none of them round. */
const PROFILES: readonly Profile[] = [
  (t) => ({ at: 0.5, tall: 0.12 + 0.88 * t }),
  (t) => ({ at: 0.72 - 0.44 * t, tall: 0.34 + 0.22 * (1 - Math.abs(t * 2 - 1)) }),
  (t) => ({ at: 0.5, tall: 1 - 0.84 * Math.abs(t * 2 - 1) }),
  (t) => ({ at: 0.5 + (t < 0.5 ? -0.16 : 0.16), tall: 0.28 + 0.4 * ((t * 2) % 1) }),
];

const slices = (s: ThemeSheet, box: Box, count: number): void => {
  const profile = PROFILES[s.ask.drawing % PROFILES.length] as Profile;
  const run = glow(s);
  const stops = [...run, ...[...run].reverse().slice(1)];
  const wide = box.width / count;
  for (const i of range(count)) {
    const { at, tall } = profile(count > 1 ? i / (count - 1) : 1);
    const height = box.height * tall;
    const y = box.y + Math.min(box.height - height, Math.max(0, box.height * at - height / 2));
    s.fade({ height, width: wide * 1.01, x: box.x + wide * i, y }, stops, "down");
  }
};

const slicesOn =
  (place: (s: ThemeSheet) => Box, count: number) =>
  (s: ThemeSheet): void => {
    s.fill(s.all, s.tone.ground);
    slices(s, place(s), count);
  };

const slicesUnder: ThemeLayout = {
  bare: slicesOn((s) => inset(s.all, s.m * 1.4), 14),
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const box = s.wide
      ? { height: s.h - s.m * 2, width: s.w * 0.5, x: s.w * 0.5 - s.m, y: s.m }
      : { height: s.h * 0.52, width: s.w - s.m * 2, x: s.m, y: s.h * 0.48 - s.m };
    slices(s, box, 13);
    const width = s.wide ? box.x - s.m * 2 : s.w - s.m * 2;
    const foot = s.title(
      { height: s.h * (s.wide ? 0.58 : 0.29), width, x: s.m, y: s.m * 0.8 },
      { face: s.face("body", 500, -0.045), leading: 1, most: 0.118 }
    );
    s.body({ width: width * 0.8, x: s.m, y: foot + s.m * 0.45 }, { size: s.u * 0.03 });
    if (s.wide) {
      s.logo({ foot: s.h - s.m, x: s.m }, { width: 0.17 });
    }
  },
  id: "under",
  label: "Words over slices",
  picture: "none",
};

const slicesEdge: ThemeLayout = {
  bare: slicesOn((s) => s.all, 9),
  build: (s) => {
    slicesOn((t) => ({ ...t.all, height: t.h * 0.7 }), 9)(s);
    const look = { face: s.face("body", 500, -0.045), leading: 1, most: 0.1 };
    const box = { height: s.h * 0.24 - s.m, width: (s.w - s.m * 2) * (s.wide ? 0.7 : 0.94), x: s.m, y: 0 };
    s.title({ ...box, y: s.h * 0.7 + s.m * 0.6 }, look);
    s.logo({ foot: s.h - s.m * 0.8, x: s.w - s.m }, { align: "right", width: 0.15 });
  },
  id: "edge",
  label: "Slices to the edge",
  picture: "none",
};

// ---- Planes: see-through sheets, each a step on from the last.

const PLANES = 9;

const planes = (s: ThemeSheet, box: Box, tone: Tone = s.tone): void => {
  const size = { ...box, height: Math.round(box.height), width: Math.round(box.width) };
  const { main, paper, second } = s.base;
  // One color to another that share no muddy middle.
  const from = tone.ground === main ? second : main;
  const to = tone.ground === paper || tone.ground === second ? second : paper;
  const ends = tone.ground === second ? [main, paper] : [from, to];
  const [first = main, last = paper] =
    tone.ground === s.at(0).ground && lightOf(tone.ground) < 0.05
      ? [second, paper]
      : ends;
  const lean = s.ask.drawing % 2 ? -1 : 1;
  const wide = size.width * 0.46;
  const rise = Math.min(size.height * 0.24, wide * 0.55);
  for (const i of range(PLANES)) {
    const t = i / (PLANES - 1);
    const x = (size.width - wide) * t;
    const shrink = size.height * 0.1 * t;
    const [top, foot] = [shrink, size.height - shrink];
    const points =
      lean > 0
        ? [[x, top + rise], [x + wide, top], [x + wide, foot - rise], [x, foot]]
        : [[x, top], [x + wide, top + rise], [x + wide, foot], [x, foot - rise]];
    const d = `${points.map(([px = 0, py = 0], k) => `${k ? "L" : "M"}${Math.round(px)} ${Math.round(py)}`).join("")}Z`;
    s.path(size, d, mix(first, last, t), 0, 0.42);
  }
};

const planesUnder: ThemeLayout = {
  bare: (s) => {
    s.fill(s.all, s.tone.ground);
    planes(s, inset(s.all, s.m * 1.8));
  },
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const box = s.wide
      ? { height: s.h - s.m * 2.4, width: s.w * 0.52, x: s.w * 0.48 - s.m, y: s.m * 1.2 }
      : { height: s.h * 0.58, width: s.w - s.m * 2.6, x: s.m * 1.3, y: s.m };
    planes(s, box);
    const width = s.wide ? box.x - s.m * 1.6 : s.w - s.m * 2;
    const look = { face: s.face("headline", 400, -0.03), leading: 1.06, most: 0.108 };
    const room = { height: s.h * (s.wide ? 0.6 : 0.24), width, x: s.m, y: 0 };
    s.title(
      { ...room, y: s.wide ? s.m * 0.8 : s.h - s.m * 2.4 - s.titleHeight(room, look) },
      look
    );
    s.logo({ foot: s.h - s.m * 0.8, x: s.m }, { width: 0.17 });
    s.label(
      { width: width * 0.5, x: s.wide ? s.w * 0.5 : s.w * 0.5, y: s.h - s.m * 0.8 - s.smallSize * 1.2 },
      { align: "right" }
    );
  },
  id: "over-words",
  label: "Planes over words",
  picture: "none",
};

const planesEdge: ThemeLayout = {
  bare: (s) => {
    s.fill(s.all, s.tone.ground);
    planes(s, { height: s.h * 1.1, width: s.w * 1.1, x: -s.w * 0.05, y: -s.h * 0.05 });
  },
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    planes(s, { height: s.h * 0.9, width: s.w * 0.92, x: s.w * 0.36, y: s.h * (s.wide ? 0.2 : 0.36) });
    const width = s.w * (s.wide ? 0.5 : 0.82);
    const foot = s.title(
      { height: s.h * 0.3, width, x: s.m, y: s.m * 0.8 },
      { face: s.face("headline", 400, -0.03), leading: 1.06, most: 0.108 }
    );
    s.body({ width: width * (s.wide ? 0.52 : 0.8), x: s.m, y: foot + s.m * 0.5 }, { size: s.u * 0.029 });
    s.logo({ foot: s.h - s.m * 0.8, x: s.m }, { width: 0.17 });
  },
  id: "off-the-edge",
  label: "Planes off the edge",
  picture: "none",
};

// ---- Nested: squares inside squares, each with the same run of color.

const nested = (s: ThemeSheet, box: Box): void => {
  const { accent, main, paper, second } = s.base;
  const { ground } = s.tone;
  const pairs: Record<string, [string, string]> = {
    [accent]: [paper, second],
    [main]: [paper, main],
    [second]: [paper, main],
  };
  const [light, deep] = pairs[ground] ?? [accent, second];
  const steps = 11;
  let { height, width, y } = box;
  for (const _ of range(steps)) {
    s.fade({ height, width, x: box.x + (box.width - width) / 2, y }, [light, mix(light, deep, 0.5), deep], "down");
    const next = 0.8;
    y += height * (1 - next);
    height *= next;
    width *= next;
  }
};

const nestedCenter: ThemeLayout = {
  bare: (s) => {
    s.fill(s.all, s.tone.ground);
    nested(s, inset(s.all, s.m * 1.8));
  },
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const side = s.wide ? s.h - s.m * 2.4 : s.w - s.m * 2;
    const box = s.wide
      ? { height: side, width: side, x: s.w - side - s.m * 1.2, y: s.m * 1.2 }
      : { height: Math.min(side, s.h * 0.66), width: side, x: s.m, y: 0 };
    if (!s.wide) {
      box.y = s.h - s.m - box.height;
    }
    nested(s, box);
    const width = s.wide ? box.x - s.m * 2 : s.w - s.m * 2;
    s.title(
      { height: s.wide ? s.h * 0.6 : box.y - s.m * 1.5, width, x: s.m, y: s.m * 0.8 },
      { face: s.face("body", 500, -0.04), leading: 1.03, most: 0.1 }
    );
    if (s.wide) {
      s.logo({ foot: s.h - s.m, x: s.m }, { width: 0.17 });
    }
  },
  id: "under",
  label: "Words over squares",
  picture: "none",
};

const nestedEdge: ThemeLayout = {
  bare: (s) => nested(s, s.all),
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    nested(s, s.all);
    const box = { height: s.h * 0.32, width: s.w * (s.wide ? 0.34 : 0.52), x: 0, y: 0 };
    box.y = s.h - box.height;
    s.fill(box, s.tone.ground);
    const pad = s.m * 0.8;
    s.title(
      { height: box.height - pad * 2.6, width: box.width - pad * 1.7, x: pad, y: box.y + pad * 0.8 },
      { face: s.face("body", 500, -0.04), leading: 1.05, most: 0.066 }
    );
    s.logo({ foot: s.h - pad, x: pad }, { width: 0.15 });
  },
  id: "edge",
  label: "Squares to the edge",
  picture: "none",
};

const noLayout = (s: ThemeSheet): void => {
  s.fill(s.all, s.tone.ground);
  s.draw(inset(s.all, s.m * 2), PLAIN);
};

export const SHAPE_THEMES: readonly CoverTheme[] = [
  {
    about: "A small bold headline over one geometric study",
    bare: (s, layout) => {
      if (layout.id === "four") {
        layout.build(s);
        return;
      }
      s.fill(s.all, s.tone.ground);
      study(s, layout.id === "edge" ? s.all : inset(s.all, s.m * 1.4));
    },
    id: "studies",
    layouts: [studyPoster, studyEdge, studyFour],
    look: NO_PICTURE,
    name: "Studies",
  },
  {
    about: "A framed window: words on one side, a grid that steps on the other",
    bare: noLayout,
    id: "window",
    layouts: [windowed(false), windowed(true), windowPlain],
    look: NO_PICTURE,
    name: "Window",
  },
  {
    about: "A dense field of outlined blocks",
    bare: noLayout,
    id: "blocks",
    layouts: [blocksFull, blocksHalf],
    look: NO_PICTURE,
    name: "Blocks",
  },
  {
    about: "A run of color, cut into steps",
    bare: noLayout,
    id: "slices",
    layouts: [slicesUnder, slicesEdge],
    look: NO_PICTURE,
    name: "Slices",
  },
  {
    about: "See-through sheets, each a step on from the last",
    bare: noLayout,
    id: "planes",
    layouts: [planesUnder, planesEdge],
    look: NO_PICTURE,
    name: "Planes",
  },
  {
    about: "Squares inside squares, each with the same run of color",
    bare: noLayout,
    id: "nested",
    layouts: [nestedCenter, nestedEdge],
    look: NO_PICTURE,
    name: "Nested",
  },
];
