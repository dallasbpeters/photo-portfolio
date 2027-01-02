import type { Box } from "../../../../creative/creativeModel";
import type { CoverTheme, ThemeLayout } from "../coverTheme";
import { spokes } from "../flatArt";
import { FINE, PLAIN } from "../linework";
import { oneColor } from "../themeFills";
import { THEME_LOOKS } from "../themeLooks";
import type { ThemeSheet } from "../themeSheet";
import { bodyIn, inset, titleAndBody } from "./shared";

// Ruled like the cover of one.

const name = (
  s: ThemeSheet,
  x: number,
  y: number,
  width: number,
  color: string
) =>
  s.lines({ width, x, y }, [s.ask.name], {
    color,
    face: s.face("body", 700, -0.035),
    leading: 1,
    size: s.u * 0.058,
  });

/** A lone picture on its own ground, or the theme's drawing in its place. */
const lone = (s: ThemeSheet, box: Box, drawing: () => void): void => {
  if (s.ask.image) {
    s.fill(box, s.tone.ground);
  }
  const gap = Math.min(box.height, box.width) * 0.08;
  s.picture(s.ask.image ? inset(box, gap) : box, drawing, { fit: "contain" });
};

const report: ThemeLayout = {
  build: (s) => {
    const paper = s.at(1);
    const head = s.h * 0.2;
    const foot = s.h * (s.wide ? 0.3 : 0.28);
    const cut = s.w * 0.68;
    s.fill(s.all, s.ask.paper);
    name(s, s.m, s.m * 0.8, cut - s.m * 2, s.ask.ink);
    s.label(
      { width: cut - s.m * 2, x: s.m, y: s.m * 0.8 + s.u * 0.075 },
      { color: s.ask.ink }
    );
    s.rule(cut, 0, head, s.ask.ink, true);
    s.draw(
      {
        height: head - s.m,
        width: s.w - cut - s.m,
        x: cut + s.m / 2,
        y: s.m / 2,
      },
      PLAIN,
      { ...paper, ground: s.ask.paper, line: s.ask.ink, words: s.ask.ink }
    );
    const box = { height: s.h - head - foot, width: s.w, x: 0, y: head };
    lone(s, box, () => {
      s.fill(box, s.at(1).ground);
      s.flat(
        {
          ...box,
          height: box.height * 0.9,
          width: box.width * 0.8,
          x: box.width * 0.1,
          y: box.y + box.height * 0.05,
        },
        s.at(1)
      );
    });
    s.fill({ height: foot, width: s.w, x: 0, y: s.h - foot }, s.tone.ground);
    s.title(
      {
        height: foot - s.m * 1.6,
        width: s.w - s.m * 2,
        x: s.m,
        y: s.h - foot + s.m * 0.8,
      },
      { face: s.face("headline", 400, -0.02), leading: 1.1, most: 0.085 }
    );
  },
  id: "report",
  label: "Picture between rules",
  picture: "flat",
};

const ruled: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const { words } = s.tone;
    const [y1, y2] = [s.h * 0.2, s.h * 0.6];
    const x = s.w * 0.48;
    s.rule(0, y1, s.w, words);
    s.rule(0, y2, s.w, words);
    s.rule(x, y2, s.h - y2, words, true);
    s.label({ width: s.w - s.m * 2, x: s.m, y: s.m });
    s.title(
      {
        height: y2 - y1 - s.m * 1.2,
        width: s.w - s.m * 2,
        x: s.m,
        y: y1 + s.m * 0.6,
      },
      { face: s.face("body", 700, -0.04), leading: 1, most: 0.13 }
    );
    const cell = (s.h - y2) / 2;
    const size = { height: cell * 0.72, width: x * 0.6, x: x * 0.2 };
    s.draw({ ...size, y: y2 + cell * 0.14 }, PLAIN, { ...s.tone, line: words });
    s.draw(
      { ...size, y: y2 + cell * 1.1 },
      PLAIN,
      { ...s.tone, line: words },
      3
    );
    bodyIn(
      s,
      {
        height: s.h - y2 - s.m * 1.8 - s.u * 0.042,
        width: s.w - x - s.m * 1.4,
        x: x + s.m * 0.6,
        y: y2 + s.m * 0.6,
      },
      {
        face: s.face("headline", 400, -0.015),
        leading: 1.22,
        size: s.u * (s.wide ? 0.038 : 0.042),
      }
    );
    s.logo(
      { foot: s.h - s.m * 0.8, x: s.w - s.m },
      { align: "right", width: 0.15 }
    );
  },
  id: "ruled",
  label: "Ruled in cells",
  picture: "none",
};

const column: ThemeLayout = {
  build: (s) => {
    const side = s.w * (s.wide ? 0.28 : 0.38);
    const { ink, paper } = s.ask;
    s.fill(s.all, paper);
    name(s, s.m * 0.7, s.m * 0.8, side - s.m, ink);
    s.rule(0, s.h * 0.14, side, ink);
    s.label(
      { width: side - s.m, x: s.m * 0.7, y: s.h * 0.14 + s.m * 0.4 },
      { color: ink }
    );
    const look = { color: ink, size: s.u * 0.027 };
    const tall = s.bodyHeight(side - s.m * 1.4, look);
    s.body(
      { width: side - s.m * 1.4, x: s.m * 0.7, y: s.h - s.m * 0.8 - tall },
      look
    );
    const top = { height: s.h * 0.5, width: s.w - side, x: side, y: 0 };
    s.fill(top, s.tone.ground);
    s.title(
      {
        height: top.height - s.m * 1.4,
        width: top.width - s.m * 1.4,
        x: side + s.m * 0.7,
        y: s.m * 0.6,
      },
      { face: s.face("headline", 400, -0.02), leading: 1.1, most: 0.1 }
    );
    const box = {
      height: s.h - top.height,
      width: top.width,
      x: side,
      y: top.height,
    };
    lone(s, box, () => {
      const tone = s.at(2);
      s.fill(box, tone.ground);
      s.draw(box, FINE, tone, 3);
    });
  },
  id: "column",
  label: "A column and a picture",
  picture: "flat",
};

const strip = (photo: boolean): ThemeLayout => ({
  build: (s) => {
    const side = s.w * (s.wide ? 0.2 : 0.24);
    const ground = photo ? s.ask.paper : s.tone.ground;
    const words = photo ? s.ask.ink : s.tone.words;
    s.fill(s.all, ground);
    const hot = s.at(photo ? 0 : 2);
    const box = s.bleed({ height: s.h, width: side, x: s.w - side, y: 0 });
    s.fill(box, hot.ground);
    const lines = spokes(box.width, box.height, s.ask.drawing + 1);
    s.path(box, lines.many, hot.words);
    s.path(box, lines.few, hot.pop);
    const top = photo ? s.h * 0.34 : 0;
    if (photo) {
      const at = { height: top, width: s.w - side, x: 0, y: 0 };
      s.fill(at, hot.ground);
      s.picture(at, () => s.draw(at, FINE, hot, 1), {
        filter: oneColor(s.ask.ink, hot.ground),
      });
    }
    const width = s.w - side - s.m * 2;
    const y = top + (photo ? s.m * 0.9 : s.h * 0.3);
    const label = s.label({ width, x: s.m, y }, { color: words, upper: true });
    const from = label + s.smallSize * 0.6;
    titleAndBody(
      s,
      { height: s.h - from - s.m * 1.6 - s.u * 0.06, width, x: s.m, y: from },
      {
        color: words,
        face: s.face("body", 700, -0.035),
        leading: 1.02,
        most: 0.105,
      }
    );
    s.logo({ foot: s.h - s.m, x: s.m }, { ground, width: 0.2 });
  },
  id: photo ? "strip-photo" : "strip",
  label: photo ? "One-color photo and lines" : "Lines down the side",
  picture: photo ? "photo" : "none",
});

export const reportTheme: CoverTheme = {
  ...THEME_LOOKS.report,
  about: "Ruled like a report, with one picture and a strip of lines",
  bare: (s) => {
    const side = s.w * (s.wide ? 0.2 : 0.24);
    const cut = s.h * 0.62;
    const hot = s.at(2);
    s.fill(s.all, s.tone.ground);
    const band = s.bleed({ height: s.h, width: side, x: s.w - side, y: 0 });
    s.fill(band, hot.ground);
    s.path(
      band,
      spokes(band.width, band.height, s.ask.drawing + 1).many,
      hot.words
    );
    const box = { height: cut, width: s.w - side, x: 0, y: 0 };
    s.picture(box, () => {
      s.fill(box, s.at(1).ground);
      s.flat(inset(box, s.m * 1.4), s.at(1));
    });
    const cell = (s.w - side) / 2;
    const low = { height: s.h - cut, width: cell, x: 0, y: cut };
    s.draw(inset(low, s.m), PLAIN);
    s.draw(inset({ ...low, x: cell }, s.m), PLAIN, s.tone, 2);
    s.rule(cell, cut, s.h - cut, s.tone.words, true);
  },
  first: 4,
  id: "report",
  layouts: [report, ruled, column, strip(true), strip(false)],
  name: "Report",
  spread: {
    art: (s, on) => {
      const box = s.bleed(on);
      const hot = s.at(2);
      s.fill(box, hot.ground);
      s.picture(on, () => {
        const lines = spokes(box.width, box.height, s.ask.drawing + 1);
        s.path(box, lines.many, hot.words);
        s.path(box, lines.few, hot.pop);
      });
    },
    edge: true,
    head: (s) => ({ face: s.face("body", 700, -0.035), leading: 1.02 }),
  },
};
