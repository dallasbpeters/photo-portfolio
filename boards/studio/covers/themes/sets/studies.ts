import type { Box } from "../../../../creative/creativeModel";
import type { CoverTheme, ThemeLayout } from "../coverTheme";
import { STUDIES } from "../studies";
import { THEME_LOOKS } from "../themeLooks";
import type { ThemeSheet } from "../themeSheet";
import { inset } from "./shared";

// A small bold title over one geometric study.

const small = (s: ThemeSheet) => s.face("headline", 700, -0.02);

const study = (
  s: ThemeSheet,
  box: Box,
  color = s.tone.words,
  turn = 0
): void => {
  const pick = STUDIES[(s.ask.drawing + turn) % STUDIES.length];
  const size = s.bleed(box);
  s.path(size, pick?.draw(size.width, size.height) ?? "", color);
};

const studyPoster: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const side = s.wide ? s.h - s.m * 2 : Math.min(s.w - s.m * 2, s.h * 0.62);
    const width = s.wide ? s.w - side - s.m * 3 : s.w - s.m * 2;
    const foot = s.title(
      {
        height: s.h * (s.wide ? 0.6 : 0.19),
        width: width * 0.86,
        x: s.m,
        y: s.m * 0.85,
      },
      { face: small(s), leading: 1.04, most: 0.074 }
    );
    s.label(
      { width, x: s.m, y: foot + s.m * 0.45 },
      { face: s.face("body", 400), size: s.u * 0.028 }
    );
    const box = {
      height: side,
      width: s.wide ? side : s.w - s.m * 2,
      x: s.wide ? s.w - s.m - side : s.m,
      y: s.wide ? s.m : s.h - s.m - side,
    };
    s.picture(box, () => study(s, box), { fit: "contain" });
    s.logo(
      s.wide
        ? { foot: s.h - s.m, x: s.m }
        : { foot: s.m + s.u * 0.045, x: s.w - s.m },
      { align: s.wide ? "left" : "right", width: 0.15 }
    );
  },
  id: "poster",
  label: "A picture under a title",
  picture: "flat",
};

const studyEdge: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    s.picture(s.all, () => study(s, s.all, s.tone.line));
    const box = {
      height: s.wide ? s.h * 0.5 : Math.max(s.h * 0.36, s.u * 0.45),
      width: s.w * (s.wide ? 0.42 : 0.66),
      x: 0,
      y: 0,
    };
    s.fill(box, s.tone.ground);
    const foot = s.title(
      {
        height: box.height * 0.62,
        width: box.width - s.m * 1.7,
        x: s.m,
        y: s.m * 0.85,
      },
      { face: small(s), leading: 1.04, most: 0.074 }
    );
    s.body(
      { width: box.width - s.m * 2, x: s.m, y: foot + s.m * 0.4 },
      { size: s.u * 0.027 }
    );
  },
  clear: "top left",
  id: "edge",
  label: "A picture to the edge",
  picture: "photo",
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
    // Over the lower two: one square is too small for a picture.
    s.picture({ height: h, width: s.w, x: 0, y: h }, () => undefined);
    const foot = s.title(
      { height: h * 0.6, width: w - gap * 1.6, x: gap, y: gap * 0.9 },
      { face: small(s), leading: 1.05, most: 0.07 }
    );
    s.body(
      { width: w - gap * 2, x: gap, y: foot + gap * 0.5 },
      { size: s.u * 0.024 }
    );
  },
  id: "four",
  label: "Squares and a picture",
  picture: "photo",
};

export const studiesTheme: CoverTheme = {
  ...THEME_LOOKS.studies,
  about: "A small bold headline over one strong shape",
  bare: (s, layout) => {
    if (layout.id === "four") {
      layout.build(s);
      return;
    }
    s.fill(s.all, s.tone.ground);
    if (layout.id === "edge") {
      s.picture(s.all, () => study(s, s.all));
      return;
    }
    const box = inset(s.all, s.m * 1.4);
    s.picture(box, () => study(s, box), { fit: "contain" });
  },
  id: "studies",
  layouts: [studyPoster, studyEdge, studyFour],
  name: "Studies",
  spread: {
    art: (s, box) => s.picture(box, () => study(s, box)),
    edge: true,
    head: (s) => ({ face: small(s), leading: 1.04 }),
  },
};
