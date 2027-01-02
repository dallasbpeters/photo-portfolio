import type { CoverTheme, ThemeLayout } from "../coverTheme";
import { FINE } from "../linework";
import { THEME_LOOKS } from "../themeLooks";
import type { ThemeSheet } from "../themeSheet";
import { inset, titleAndBody } from "./shared";

// A marker where two of them meet.

const cross = (s: ThemeSheet, x: number, y: number, color: string): void => {
  s.rule(x, 0, s.h, color, true);
  s.rule(0, y, s.w, color);
  const r = s.u * 0.014;
  s.fill({ height: r * 2, width: r * 2, x: x - r, y: y - r }, color);
};

const crossing: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const [x, y] = [s.w * 0.74, s.h * 0.5];
    const box = { height: s.h - y, width: x, x: 0, y };
    s.picture(box, () => {
      const tone = s.at(1);
      s.fill(box, tone.ground);
      s.flat(
        { ...box, height: box.height * 0.86, y: y + box.height * 0.07 },
        tone
      );
    });
    cross(s, x, y, s.tone.pop);
    titleAndBody(
      s,
      {
        height: y - s.m * (s.wide ? 2 : 3.4),
        width: x - s.m * 1.8,
        x: s.m,
        y: s.m,
      },
      { face: s.face("headline", 500, -0.025), leading: 1.08, most: 0.084 }
    );
    s.logo(
      { foot: s.h - s.m * 0.8, x: (s.w + x) / 2 },
      { align: "center", width: 0.17 }
    );
  },
  id: "corner-photo",
  label: "Photo in a cell",
  picture: "photo",
};

const crossingColumn: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const [x, y] = [s.w * 0.22, s.h * (s.wide ? 0.6 : 0.68)];
    const box = { height: y, width: s.w - x, x, y: 0 };
    s.picture(box, () => {
      const tone = s.at(3);
      s.fill(box, tone.ground);
      s.draw(box, FINE, tone, 4);
    });
    cross(s, x, y, s.tone.pop);
    s.title(
      {
        height: s.h - y - s.m * 1.5,
        width: s.w - x - s.m * 1.6,
        x: x + s.m * 0.7,
        y: y + s.m * 0.6,
      },
      { face: s.face("headline", 500, -0.025), leading: 1.08, most: 0.078 }
    );
    s.logo(
      { foot: s.m * 0.8 + s.u * 0.04, x: x / 2 },
      { align: "center", width: 0.15 }
    );
  },
  id: "column-photo",
  label: "Photo beside a column",
  picture: "photo",
};

const crossingFull: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.at(3).ground);
    s.picture(s.all, () => s.draw(s.all, FINE, s.at(3), 5));
    const [x, y] = [s.w * 0.8, s.h * 0.66];
    s.fill({ height: s.h - y, width: x, x: 0, y }, s.tone.ground);
    cross(s, x, y, s.tone.pop);
    const label = s.label({ width: x - s.m * 2, x: s.m, y: y + s.m * 0.6 });
    s.title(
      {
        height: s.h - label - s.m * 1.3,
        width: x - s.m * 1.8,
        x: s.m,
        y: label + s.smallSize * 0.5,
      },
      { face: s.face("headline", 500, -0.025), leading: 1.08, most: 0.075 }
    );
  },
  clear: "lower third",
  id: "full-photo",
  label: "Photo to the edge",
  picture: "photo",
};

const crossingFrame: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const { words } = s.tone;
    const [x1, x2] = [s.w * 0.15, s.w * 0.85];
    const [y1, y2] = [s.h * 0.24, s.h * 0.84];
    s.rule(x2, 0, s.h, words, true);
    s.rule(0, y2, s.w, words);
    cross(s, x1, y1, words);
    s.title(
      {
        height: y1 - s.m * 1.1,
        width: x2 - x1 - s.m,
        x: x1 + s.m * 0.5,
        y: s.m * 0.7,
      },
      { face: s.face("headline", 500, -0.025), leading: 1.08, most: 0.062 }
    );
    const gap = s.u * 0.035;
    const box = {
      height: y2 - y1 - gap * 2,
      width: x2 - x1 - gap * 2,
      x: x1 + gap,
      y: y1 + gap,
    };
    s.picture(box, () => s.draw(box, FINE, s.tone, 6));
    s.logo(
      { foot: s.h - s.m * 0.8, x: x2 - gap },
      { align: "right", width: 0.17 }
    );
  },
  id: "framed",
  label: "Framed by lines",
  picture: "photo",
};

export const crossingTheme: CoverTheme = {
  ...THEME_LOOKS.crossing,
  about: "Thin lines that cross, a marker where they meet, photos in the cells",
  bare: (s) => {
    const [x, y] = [s.w * 0.74, s.h * 0.24];
    s.fill(s.all, s.tone.ground);
    const box = { height: s.h - y, width: x, x: 0, y };
    s.picture(box, () => {
      s.fill(box, s.at(3).ground);
      s.draw(inset(box, s.m), FINE, s.at(3));
    });
    s.fill({ height: y, width: s.w - x, x, y: 0 }, s.at(2).ground);
    cross(s, x, y, s.tone.words);
  },
  first: 3,
  id: "crossing",
  layouts: [crossing, crossingColumn, crossingFull, crossingFrame],
  name: "Crossing",
  spread: {
    art: (s, box) => {
      s.picture(box, () => {
        s.fill(box, s.at(1).ground);
        const on = s.bleed(box);
        s.flat(inset(on, Math.min(on.height, on.width) * 0.08), s.at(1));
      });
      const color = s.tone.pop;
      const across = s.story ? box.y : box.y + box.height * 0.5;
      const down = s.story ? s.w * 0.74 : box.x + (box.x < 1 ? box.width : 0);
      s.rule(box.x, across, box.width, color);
      s.rule(down, box.y, box.height, color, true);
      const r = s.u * 0.014;
      s.fill(
        { height: r * 2, width: r * 2, x: down - r, y: across - r },
        color
      );
    },
    edge: true,
    head: (s) => ({ face: s.face("headline", 500, -0.025), leading: 1.08 }),
  },
};
