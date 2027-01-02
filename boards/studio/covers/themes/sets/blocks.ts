import type { Box } from "../../../../creative/creativeModel";
import type { CoverTheme, ThemeLayout } from "../coverTheme";
import { blockField, dealer } from "../studies";
import { mix } from "../themeColors";
import { THEME_LOOKS } from "../themeLooks";
import type { ThemeSheet } from "../themeSheet";
import { inset, noLayout, titleAndBody } from "./shared";

// A dense field of outlined blocks.

/** The blocks' share of a cover with a picture. */
const LOW = 0.14;

const field = (s: ThemeSheet, box: Box, across: number): void => {
  const size = s.bleed(box);
  const cell = size.width / across;
  const random = dealer(s.ask.drawing + 7);
  const [a, b, c] = [random() * 6, random() * 6, random() * 6];
  const wave = (i: number, j: number) =>
    Math.sin(i * 0.5 + a) +
    Math.sin(j * 0.36 + b) +
    Math.sin((i + j) * 0.27 + c);
  const speck = (i: number, j: number) =>
    dealer(Math.abs(i * 73 + j * 179 + s.ask.drawing * 31))();
  const { base } = s;
  // Mostly paper; the colors gather where the field is high, and in rows.
  const kinds = [
    {
      left: mix(base.paper, base.ink, 0.1),
      right: mix(base.paper, base.ink, 0.22),
      top: base.paper,
    },
    { left: mix(base.main, base.ink, 0.28), right: base.ink, top: base.main },
    {
      left: mix(base.accent, base.ink, 0.22),
      right: base.ink,
      top: base.accent,
    },
    {
      left: mix(base.second, base.ink, 0.3),
      right: base.ink,
      top: base.second,
    },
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

/** The picture, with a low wall of blocks along its foot, or blocks alone. */
const scene = (s: ThemeSheet, box: Box, across: number): void => {
  // The wall stands in front of the picture's foot, and not of a face.
  s.picture({ ...box, height: box.height * (1 - LOW / 2) }, () => undefined);
  const wall = s.ask.image
    ? {
        ...box,
        height: box.height * LOW,
        y: box.y + box.height * (1 - LOW),
      }
    : box;
  s.fill(wall, s.ask.paper);
  field(s, wall, across);
};

const blocksFull: ThemeLayout = {
  bare: (s) => {
    scene(s, s.all, s.wide ? 30 : 19);
  },
  build: (s) => {
    scene(s, s.all, s.wide ? 30 : 19);
    const box = {
      height: s.h * (s.wide ? 0.6 : 0.36),
      width: s.w * (s.wide ? 0.44 : 0.72),
      x: 0,
      y: 0,
    };
    s.fill(box, s.tone.ground);
    s.title(
      {
        height: box.height - s.m * 2.9,
        width: box.width - s.m * 1.7,
        x: s.m,
        y: s.m * 0.8,
      },
      { face: s.face("headline", 600, -0.03), leading: 1.03, most: 0.088 }
    );
    s.logo({ foot: box.height - s.m * 0.8, x: s.m }, { width: 0.17 });
  },
  clear: "top left",
  id: "field",
  label: "A field of blocks",
  picture: "photo",
};

const blocksHalf: ThemeLayout = {
  bare: (s) => {
    s.fill(s.all, s.tone.ground);
    scene(s, inset(s.all, s.m), s.wide ? 26 : 16);
  },
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const box = s.wide
      ? { height: s.h, width: s.w * 0.56, x: s.w * 0.44, y: 0 }
      : { height: s.h * 0.6, width: s.w, x: 0, y: s.h * 0.4 };
    scene(s, box, s.wide ? 17 : 19);
    const width = s.wide ? box.x : s.w;
    const top = s.wide ? s.h : box.y;
    titleAndBody(
      s,
      { height: top - s.m * 3, width: width - s.m * 2, x: s.m, y: s.m * 0.8 },
      { face: s.face("headline", 600, -0.03), leading: 1.03, most: 0.108 }
    );
    s.logo({ foot: top - s.m * 0.8, x: s.m }, { width: 0.17 });
    s.label(
      {
        width: width - s.m * 2.5 - s.u * 0.17,
        x: s.m * 1.5 + s.u * 0.17,
        y: top - s.m * 0.8 - s.smallSize * 1.2,
      },
      { align: "right" }
    );
  },
  id: "half",
  label: "Words over the field",
  picture: "photo",
};

export const blocksTheme: CoverTheme = {
  ...THEME_LOOKS.blocks,
  about: "A dense field of outlined blocks",
  bare: noLayout,
  id: "blocks",
  layouts: [blocksFull, blocksHalf],
  name: "Blocks",
  spread: {
    art: (s, box) => scene(s, box, s.band ? 15 : 17),
    edge: true,
    head: (s) => ({ face: s.face("headline", 600, -0.03), leading: 1.03 }),
  },
};
