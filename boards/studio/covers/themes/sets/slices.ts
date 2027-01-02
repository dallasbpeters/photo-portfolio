import type { Box } from "../../../../creative/creativeModel";
import type { CoverTheme, ThemeLayout } from "../coverTheme";
import { THEME_LOOKS } from "../themeLooks";
import type { ThemeSheet } from "../themeSheet";
import { inset, noLayout, range, titleAndBody } from "./shared";

// A run of color cut into steps.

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
  (t) => ({
    at: 0.72 - 0.44 * t,
    tall: 0.34 + 0.22 * (1 - Math.abs(t * 2 - 1)),
  }),
  (t) => ({ at: 0.5, tall: 1 - 0.84 * Math.abs(t * 2 - 1) }),
  (t) => ({
    at: 0.5 + (t < 0.5 ? -0.16 : 0.16),
    tall: 0.28 + 0.4 * ((t * 2) % 1),
  }),
];

/** As tall as the slices are at least, where a picture shows in them. */
const SHOWS = 0.62;

/** The picture, cut to the slices' own steps by the ground around them. */
const cut = (s: ThemeSheet, box: Box, count: number, profile: Profile) => {
  const wide = box.width / count;
  for (const i of range(count)) {
    const { at, tall } = profile(count > 1 ? i / (count - 1) : 1);
    const spare = box.height * (1 - SHOWS) * (1 - tall);
    const over = spare * Math.min(1, Math.max(0, at));
    const strip = { width: wide + 1, x: box.x + wide * i };
    s.fill({ ...strip, height: over, y: box.y }, s.tone.ground);
    s.fill(
      {
        ...strip,
        height: spare - over,
        y: box.y + box.height - (spare - over),
      },
      s.tone.ground
    );
  }
};

const slices = (s: ThemeSheet, on: Box, count: number): void => {
  const box = s.bleed(on);
  const profile = PROFILES[s.ask.drawing % PROFILES.length] as Profile;
  s.picture(on, () => undefined);
  if (s.ask.image) {
    cut(s, box, count, profile);
    return;
  }
  const run = glow(s);
  const stops = [...run, ...[...run].reverse().slice(1)];
  const wide = box.width / count;
  for (const i of range(count)) {
    const { at, tall } = profile(count > 1 ? i / (count - 1) : 1);
    const height = box.height * tall;
    const y =
      box.y +
      Math.min(box.height - height, Math.max(0, box.height * at - height / 2));
    s.fade(
      { height, width: wide * 1.01, x: box.x + wide * i, y },
      stops,
      "down"
    );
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
      : {
          height: s.h * 0.52,
          width: s.w - s.m * 2,
          x: s.m,
          y: s.h * 0.48 - s.m,
        };
    slices(s, box, 13);
    const width = s.wide ? box.x - s.m * 2 : s.w - s.m * 2;
    const height = s.wide ? s.h - s.m * 3.4 : box.y - s.m * 1.4;
    titleAndBody(
      s,
      { height, width, x: s.m, y: s.m * 0.8 },
      { face: s.face("headline", 500, -0.035), leading: 1, most: 0.118 }
    );
    if (s.wide) {
      s.logo({ foot: s.h - s.m, x: s.m }, { width: 0.17 });
    }
  },
  id: "under",
  label: "Words over slices",
  picture: "photo",
};

const slicesEdge: ThemeLayout = {
  bare: slicesOn((s) => s.all, 9),
  build: (s) => {
    slicesOn((t) => ({ ...t.all, height: t.h * 0.7 }), 9)(s);
    const look = {
      face: s.face("headline", 500, -0.035),
      leading: 1,
      most: 0.1,
    };
    const box = {
      height: s.h * 0.24 - s.m,
      width: (s.w - s.m * 2) * (s.wide ? 0.7 : 0.94),
      x: s.m,
      y: 0,
    };
    s.title({ ...box, y: s.h * 0.7 + s.m * 0.6 }, look);
    s.logo(
      { foot: s.h - s.m * 0.8, x: s.w - s.m },
      { align: "right", width: 0.15 }
    );
  },
  id: "edge",
  label: "Slices to the edge",
  picture: "photo",
};

export const slicesTheme: CoverTheme = {
  ...THEME_LOOKS.slices,
  about: "A run of color or a picture, cut into steps",
  bare: noLayout,
  id: "slices",
  layouts: [slicesUnder, slicesEdge],
  name: "Slices",
  spread: {
    art: (s, box) => slices(s, box, 14),
    edge: false,
    head: (s) => ({ face: s.face("headline", 500, -0.035), leading: 1.02 }),
  },
};
