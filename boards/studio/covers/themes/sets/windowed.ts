import type { Box } from "../../../../creative/creativeModel";
import type { CoverTheme, ThemeLayout } from "../coverTheme";
import { stepGrid } from "../studies";
import { THEME_LOOKS } from "../themeLooks";
import type { ThemeSheet } from "../themeSheet";
import { inset, noLayout, range, titleAndBody } from "./shared";

// A framed panel of words beside a grid that steps.

/** The colors of a stepped grid, from the top down. */
const bandsOf = (s: ThemeSheet): string[] =>
  [s.at(3), s.at(1), s.at(2), s.at(4)]
    .map((tone) => tone.ground)
    .filter((color) => color !== s.ask.paper)
    .slice(0, 4);

const grid = (s: ThemeSheet, box: Box, cell: number, turn = 0): void => {
  const colors = bandsOf(s);
  const size = s.bleed(box);
  const made = stepGrid(size.width, size.height, {
    bands: colors.length,
    cell,
    seed: s.ask.drawing + turn,
  });
  if (s.ask.image) {
    s.picture(box, () => undefined);
    // Only the lowest steps, so what is in the picture stays in sight.
    s.path(size, made.bands.at(-1) ?? "", colors[0] ?? s.ask.ink);
    return;
  }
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
      {
        height: mark,
        width: mark,
        x: outer.x + bar * (0.45 + i * 0.55),
        y: outer.y + bar * 0.35,
      },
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
      ? {
          ...room,
          width: room.width * share,
          x: gridFirst ? room.x + room.width * (1 - share) : room.x,
        }
      : {
          ...room,
          height: room.height * share,
          y: gridFirst ? room.y + room.height * (1 - share) : room.y,
        };
    const rest = s.wide
      ? {
          ...room,
          width: room.width - words.width,
          x: gridFirst ? room.x : room.x + words.width,
        }
      : {
          ...room,
          height: room.height - words.height,
          y: gridFirst ? room.y : room.y + words.height,
        };
    s.fill(words, paper);
    grid(s, rest, s.u / 15);
    const pad = s.m * 0.7;
    const row = s.u * 0.13;
    const foot = words.y + words.height - row;
    titleAndBody(
      s,
      {
        height: words.height - row - pad * 1.8,
        width: words.width - pad * 1.8,
        x: words.x + pad,
        y: words.y + pad * 0.7,
      },
      {
        color: ink,
        face: s.face("headline", 400, -0.025),
        leading: 1.06,
        most: 0.094,
      }
    );
    s.rule(words.x, foot, words.width, ink);
    const first = s.u * 0.25;
    s.logo(
      { foot: foot + row * 0.66, x: words.x + first / 2 },
      { align: "center", ground: paper, width: 0.16 }
    );
    s.rule(words.x + first, foot, row, ink, true);
    s.label(
      {
        width: words.width - first - pad * 1.4,
        x: words.x + first + pad * 0.7,
        y: foot + row / 2 - s.smallSize * 0.66,
      },
      { align: "right", color: ink, upper: true }
    );
  },
  id: gridFirst ? "grid-first" : "words-first",
  label: gridFirst ? "Picture, then words" : "Words, then picture",
  picture: "photo",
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
      {
        height: box.height * 0.64,
        width: box.width - pad * 1.8,
        x: box.x + pad,
        y: box.y + pad * 0.7,
      },
      {
        color: s.ask.ink,
        face: s.face("headline", 400, -0.025),
        leading: 1.06,
        most: 0.084,
      }
    );
    s.logo(
      { foot: box.y + box.height - pad, x: box.x + pad },
      { ground: s.ask.paper, width: 0.15 }
    );
    s.label(
      {
        width: box.width * 0.55,
        x: box.x + box.width * 0.45 - pad,
        y: box.y + box.height - pad - s.smallSize * 1.2,
      },
      { align: "right", color: s.ask.ink, upper: true }
    );
  },
  clear: "lower left",
  id: "full-grid",
  label: "Words on the picture",
  picture: "photo",
};

export const windowedTheme: CoverTheme = {
  ...THEME_LOOKS.window,
  about: "A framed window: words on one side, a stepped picture on the other",
  bare: noLayout,
  id: "window",
  layouts: [windowed(false), windowed(true), windowPlain],
  name: "Window",
  spread: {
    art: (s, box) => {
      outline(s, box, s.tone.words);
      const gap = s.u * 0.018;
      grid(s, inset(box, gap), Math.min(box.height, box.width) / 9);
    },
    edge: false,
    head: (s) => ({ face: s.face("headline", 400, -0.025), leading: 1.06 }),
  },
};
