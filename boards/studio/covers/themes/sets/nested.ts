import type { Box } from "../../../../creative/creativeModel";
import type { CoverTheme, ThemeLayout } from "../coverTheme";
import { mix } from "../themeColors";
import { THEME_LOOKS } from "../themeLooks";
import type { ThemeSheet } from "../themeSheet";
import { inset, noLayout, range, titleAndBody } from "./shared";

// Squares inside squares, each with the same run of color.

const nested = (s: ThemeSheet, on: Box): void => {
  const box = s.bleed(on);
  const { accent, main, paper, second } = s.base;
  const { ground } = s.tone;
  const pairs: Record<string, [string, string]> = {
    [accent]: [paper, second],
    [main]: [paper, main],
    [second]: [paper, main],
  };
  const [light, deep] = pairs[ground] ?? [accent, second];
  const pictured = Boolean(s.ask.image);
  const steps = pictured ? 3 : 11;
  const next = pictured ? 0.88 : 0.8;
  let { height, width, y } = box;
  for (const _ of range(steps)) {
    s.fade(
      { height, width, x: box.x + (box.width - width) / 2, y },
      [light, mix(light, deep, 0.5), deep],
      "down"
    );
    y += height * (1 - next);
    height *= next;
    width *= next;
  }
  s.picture(
    { height, width, x: box.x + (box.width - width) / 2, y },
    () => undefined
  );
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
    titleAndBody(
      s,
      {
        height: s.wide ? s.h * 0.6 : box.y - s.m * 1.5,
        width,
        x: s.m,
        y: s.m * 0.8,
      },
      { face: s.face("headline", 500, -0.03), leading: 1.03, most: 0.1 }
    );
    if (s.wide) {
      s.logo({ foot: s.h - s.m, x: s.m }, { width: 0.17 });
    }
  },
  id: "under",
  label: "Words over squares",
  picture: "photo",
};

const nestedEdge: ThemeLayout = {
  bare: (s) => nested(s, s.all),
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    nested(s, s.all);
    const box = {
      height: s.h * 0.32,
      width: s.w * (s.wide ? 0.34 : 0.52),
      x: 0,
      y: 0,
    };
    box.y = s.h - box.height;
    s.fill(box, s.tone.ground);
    const pad = s.m * 0.8;
    s.title(
      {
        height: box.height - pad * 2.6,
        width: box.width - pad * 1.7,
        x: pad,
        y: box.y + pad * 0.8,
      },
      { face: s.face("headline", 500, -0.03), leading: 1.05, most: 0.066 }
    );
    s.logo({ foot: s.h - pad, x: pad }, { width: 0.15 });
  },
  clear: "lower left corner",
  id: "edge",
  label: "Squares to the edge",
  picture: "photo",
};

export const nestedTheme: CoverTheme = {
  ...THEME_LOOKS.nested,
  about: "Squares inside squares, a picture in the last of them",
  bare: noLayout,
  id: "nested",
  layouts: [nestedCenter, nestedEdge],
  name: "Nested",
  spread: {
    art: nested,
    edge: false,
    head: (s) => ({ face: s.face("headline", 500, -0.03), leading: 1.03 }),
  },
};
