import type { Box } from "../../../../creative/creativeModel";
import type { CoverTheme, ThemeLayout } from "../coverTheme";
import { lightOf, mix, type Tone } from "../themeColors";
import { THEME_LOOKS } from "../themeLooks";
import type { ThemeSheet } from "../themeSheet";
import { inset, noLayout, range } from "./shared";

// See-through sheets, each a step on from the last.

const PLANES = 9;
/** Their share of a picture's width. */
const BESIDE = 0.28;

const planes = (s: ThemeSheet, on: Box, tone: Tone = s.tone): void => {
  s.picture(on, () => undefined);
  // With a picture, a few sheets down one side of it.
  const box = s.ask.image
    ? {
        ...on,
        width: on.width * BESIDE,
        x: s.ask.drawing % 2 ? on.x : on.x + on.width * (1 - BESIDE),
      }
    : on;
  const size = s.bleed(box);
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
  const sheets = s.ask.image ? 3 : PLANES;
  for (const i of range(sheets)) {
    const t = i / (sheets - 1);
    const x = (size.width - wide) * t;
    const shrink = size.height * 0.1 * t;
    const [top, foot] = [shrink, size.height - shrink];
    const points =
      lean > 0
        ? [
            [x, top + rise],
            [x + wide, top],
            [x + wide, foot - rise],
            [x, foot],
          ]
        : [
            [x, top],
            [x + wide, top + rise],
            [x + wide, foot],
            [x, foot - rise],
          ];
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
      ? {
          height: s.h - s.m * 2.4,
          width: s.w * 0.52,
          x: s.w * 0.48 - s.m,
          y: s.m * 1.2,
        }
      : { height: s.h * 0.58, width: s.w - s.m * 2.6, x: s.m * 1.3, y: s.m };
    planes(s, box);
    const width = s.wide ? box.x - s.m * 1.6 : s.w - s.m * 2;
    const look = {
      face: s.face("headline", 400, -0.03),
      leading: 1.06,
      most: 0.108,
    };
    const room = { height: s.h * (s.wide ? 0.6 : 0.24), width, x: s.m, y: 0 };
    s.title(
      {
        ...room,
        y: s.wide ? s.m * 0.8 : s.h - s.m * 2.4 - s.titleHeight(room, look),
      },
      look
    );
    s.logo({ foot: s.h - s.m * 0.8, x: s.m }, { width: 0.17 });
    s.label(
      {
        width: width * 0.5,
        x: s.m + width * 0.5,
        y: s.h - s.m * 0.8 - s.smallSize * 1.2,
      },
      { align: "right" }
    );
  },
  id: "over-words",
  label: "Planes over words",
  picture: "photo",
};

const planesEdge: ThemeLayout = {
  bare: (s) => {
    s.fill(s.all, s.tone.ground);
    planes(s, {
      height: s.h * 1.1,
      width: s.w * 1.1,
      x: -s.w * 0.05,
      y: -s.h * 0.05,
    });
  },
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    planes(s, {
      height: s.h * 0.9,
      width: s.w * 0.92,
      x: s.w * (s.wide ? 0.47 : 0.36),
      y: s.h * (s.wide ? 0.2 : 0.36),
    });
    const width = s.w * (s.wide ? 0.41 : 0.82);
    const foot = s.title(
      { height: s.h * 0.3, width, x: s.m, y: s.m * 0.8 },
      { face: s.face("headline", 400, -0.03), leading: 1.06, most: 0.108 }
    );
    s.body(
      { width: width * 0.8, x: s.m, y: foot + s.m * 0.5 },
      { size: s.u * 0.029 }
    );
    s.logo({ foot: s.h - s.m * 0.8, x: s.m }, { width: 0.17 });
  },
  id: "off-the-edge",
  label: "Planes off the edge",
  picture: "photo",
};

export const planesTheme: CoverTheme = {
  ...THEME_LOOKS.planes,
  about: "See-through sheets of color, one over another",
  bare: noLayout,
  id: "planes",
  layouts: [planesUnder, planesEdge],
  name: "Planes",
  spread: {
    art: planes,
    edge: false,
    head: (s) => ({ face: s.face("headline", 400, -0.03), leading: 1.06 }),
  },
};
