import type { Box } from "../../../creative/creativeModel";
import type { CoverTheme, ThemeLayout } from "./coverTheme";
import { spokes } from "./flatArt";
import { FINE, PLAIN } from "./linework";
import { oneColor, type ThemeSheet } from "./themeSheet";
import { WOVEN } from "./weaveMarks";

/** The themes drawn with lines: their pictures are made here, for free. */

/** A box set in by the same amount all round. */
const inset = (box: Box, by: number): Box => ({
  height: box.height - by * 2,
  width: box.width - by * 2,
  x: box.x + by,
  y: box.y + by,
});

const LINE_LOOK =
  "A precise line drawing made only of even, thin, parallel or concentric lines on one flat color. No shading, no fills, no texture.";

/** A name and a topic along the foot, as on the back of a book. */
const footer = (s: ThemeSheet, x = s.m, width = s.w - s.m * 2): void => {
  s.logo({ foot: s.h - s.m, x }, { width: 0.17 });
  s.label(
    { width: width * 0.6, x: x + width * 0.4, y: s.h - s.m - s.smallSize * 1.2 },
    { align: "right" }
  );
};

// ---- Line study: a statement, and one fine drawing under it.

const studyFace = (s: ThemeSheet) => s.face("headline", 600, -0.02);

const study: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    if (s.wide) {
      const half = (s.w - s.m * 3) / 2;
      s.title(
        { height: s.h * 0.66, width: half, x: s.m, y: s.m },
        { face: studyFace(s), leading: 1.14, most: 0.105 }
      );
      s.draw(
        { height: s.h - s.m * 2, width: half, x: s.m * 2 + half, y: s.m },
        FINE
      );
      footer(s, s.m, half);
      return;
    }
    const inner = s.w - s.m * 2;
    const top = s.h * 0.36;
    s.title(
      { height: top - s.m, width: inner, x: s.m, y: s.m * 0.9 },
      { face: studyFace(s), leading: 1.14, most: 0.092 }
    );
    s.draw(
      { height: s.h * 0.86 - top - s.m, width: inner, x: s.m, y: top + s.m * 0.7 },
      FINE
    );
    footer(s);
  },
  id: "drawing",
  label: "Words and a drawing",
  picture: "none",
};

const studyBleed: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const split = s.wide ? s.w * 0.42 : s.h * 0.46;
    const box = s.wide
      ? { height: s.h, width: s.w - split, x: split, y: 0 }
      : { height: split, width: s.w, x: 0, y: 0 };
    s.draw(box, FINE, s.tone, 2);
    const x = s.m;
    const width = (s.wide ? split : s.w) - s.m * 2;
    const y = s.wide ? s.m : split + s.m;
    s.title(
      { height: s.h - y - s.m * 3, width, x, y },
      { face: studyFace(s), leading: 1.14, most: 0.1 }
    );
    footer(s, x, width);
  },
  id: "drawing-first",
  label: "Drawing to the edge",
  picture: "none",
};

const studyQuote: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const inner = s.w - s.m * 2;
    if (!s.ask.words.body.trim()) {
      study.build(s);
      return;
    }
    s.title(
      { height: s.h * 0.26, width: inner, x: s.m, y: s.m * 0.9 },
      { face: studyFace(s), leading: 1.14, most: 0.068 }
    );
    const size = s.u * 0.05;
    const look = { face: s.face("headline", 400, -0.01), leading: 1.34, size };
    const width = s.wide ? inner * 0.72 : inner;
    s.body(
      { width, x: s.m, y: s.h - s.m * 2.6 - s.bodyHeight(width, look) },
      look
    );
    footer(s);
  },
  id: "passage",
  label: "A longer passage",
  picture: "none",
};

// ---- Woven: a band where the lines thicken into a sign.

const woven = (at: "foot" | "top"): ThemeLayout => ({
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const face = s.face("headline", 400, -0.025);
    const band = s.wide ? s.h * 0.5 : s.h * 0.44;
    const y = at === "foot" ? s.h - band : 0;
    s.draw(
      { height: band, width: s.w, x: 0, y },
      WOVEN,
      s.tone,
      at === "foot" ? 0 : 1
    );
    const from = at === "foot" ? s.m : band + s.m;
    const inner = s.w - s.m * 2;
    const label = s.label({ width: inner, x: s.m, y: from }, { upper: true });
    s.title(
      {
        height: s.h - band - s.m * 2 - s.smallSize * 4.4,
        width: inner * (s.wide ? 0.72 : 0.94),
        x: s.m,
        y: label + s.smallSize * 0.8,
      },
      { face, leading: 1.06, most: 0.125 }
    );
    s.logo(
      { foot: (at === "foot" ? s.h - band : s.h) - s.m * 0.8, x: s.w - s.m },
      { align: "right", width: 0.15 }
    );
  },
  id: at === "foot" ? "band" : "band-top",
  label: at === "foot" ? "Sign at the foot" : "Sign on top",
  picture: "none",
});

const wovenSide: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const wide = s.wide ? s.w * 0.46 : s.w * 0.4;
    s.draw({ height: s.h, width: wide, x: s.w - wide, y: 0 }, WOVEN, s.tone, 2);
    const width = s.w - wide - s.m * 2;
    const label = s.label({ width, x: s.m, y: s.m }, { upper: true });
    s.title(
      { height: s.h * 0.66, width, x: s.m, y: label + s.smallSize * 0.8 },
      { face: s.face("headline", 400, -0.025), leading: 1.06, most: 0.082 }
    );
    s.logo({ foot: s.h - s.m, x: s.m }, { width: 0.17 });
  },
  id: "side",
  label: "Sign down the side",
  picture: "none",
};

const wovenPlain: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const width = s.w - s.m * 2;
    const label = s.label({ width, x: s.m, y: s.m }, { upper: true });
    const foot = s.title(
      { height: s.h * 0.5, width, x: s.m, y: label + s.smallSize * 0.8 },
      {
        color: s.tone.line,
        face: s.face("headline", 400, -0.025),
        leading: 1.06,
        most: 0.15,
      }
    );
    s.body({ width: width * (s.wide ? 0.6 : 0.86), x: s.m, y: foot + s.m * 0.8 });
    s.logo({ foot: s.h - s.m, x: s.w - s.m }, { align: "right", width: 0.17 });
  },
  id: "words",
  label: "Words alone",
  picture: "none",
};

// ---- One line: a very simple drawing, its title over the foot of it.

const simple = (further: number, id: string, label: string): ThemeLayout => ({
  build: (s) => {
    const tone = s.at(further);
    s.fill(s.all, tone.ground);
    const face = s.face("body", 600, -0.035);
    const width = s.w - s.m * 2;
    const tall = s.h * (s.wide ? 0.34 : 0.3);
    s.draw(
      s.wide
        ? { height: s.h * 0.86, width: s.w * 0.52, x: s.w * 0.44, y: s.h * 0.07 }
        : {
            height: s.h - tall - s.m * 2.6,
            width: s.w * 0.84,
            x: s.w * 0.08,
            y: s.m * 2.2,
          },
      PLAIN,
      tone,
      further
    );
    s.logo({ foot: s.m + s.u * 0.045, x: s.w - s.m }, {
      align: "right",
      ground: tone.ground,
      width: 0.15,
    });
    s.label({ width, x: s.m, y: s.m + s.u * 0.045 - s.smallSize * 1.25 }, { color: tone.words });
    const fit = { face, leading: 0.98, most: s.wide ? 0.13 : 0.125 };
    const box = { height: tall - s.m, width: s.wide ? s.w * 0.42 : width, x: s.m, y: 0 };
    s.title({ ...box, y: s.h - s.m * 0.8 - s.titleHeight(box, fit) }, {
      ...fit,
      color: tone.words,
    });
  },
  id,
  label,
  picture: "none",
});

// ---- Report: ruled like the cover of one.

const name = (s: ThemeSheet, x: number, y: number, width: number, color: string) =>
  s.lines({ width, x, y }, [s.ask.name], {
    color,
    face: s.face("body", 700, -0.035),
    leading: 1,
    size: s.u * 0.058,
  });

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
      { height: head - s.m, width: s.w - cut - s.m, x: cut + s.m / 2, y: s.m / 2 },
      PLAIN,
      { ...paper, ground: s.ask.paper, line: s.ask.ink, words: s.ask.ink }
    );
    const box = { height: s.h - head - foot, width: s.w, x: 0, y: head };
    s.picture(box, () => {
      s.fill(box, s.at(1).ground);
      s.flat(
        { ...box, height: box.height * 0.9, width: box.width * 0.8, x: box.width * 0.1, y: box.y + box.height * 0.05 },
        s.at(1)
      );
    });
    s.fill({ height: foot, width: s.w, x: 0, y: s.h - foot }, s.tone.ground);
    s.title(
      { height: foot - s.m * 1.6, width: s.w - s.m * 2, x: s.m, y: s.h - foot + s.m * 0.8 },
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
      { height: y2 - y1 - s.m * 1.2, width: s.w - s.m * 2, x: s.m, y: y1 + s.m * 0.6 },
      { face: s.face("body", 700, -0.04), leading: 1, most: 0.13 }
    );
    const cell = (s.h - y2) / 2;
    const size = { height: cell * 0.72, width: x * 0.6, x: x * 0.2 };
    s.draw({ ...size, y: y2 + cell * 0.14 }, PLAIN, { ...s.tone, line: words });
    s.draw({ ...size, y: y2 + cell * 1.1 }, PLAIN, { ...s.tone, line: words }, 3);
    s.body(
      { width: s.w - x - s.m * 1.4, x: x + s.m * 0.6, y: y2 + s.m * 0.6 },
      {
        face: s.face("headline", 400, -0.015),
        leading: 1.22,
        size: s.u * (s.wide ? 0.038 : 0.042),
      }
    );
    s.logo({ foot: s.h - s.m * 0.8, x: s.w - s.m }, { align: "right", width: 0.15 });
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
    s.label({ width: side - s.m, x: s.m * 0.7, y: s.h * 0.14 + s.m * 0.4 }, { color: ink });
    const look = { color: ink, size: s.u * 0.027 };
    const tall = s.bodyHeight(side - s.m * 1.4, look);
    s.body({ width: side - s.m * 1.4, x: s.m * 0.7, y: s.h - s.m * 0.8 - tall }, look);
    const top = { height: s.h * 0.5, width: s.w - side, x: side, y: 0 };
    s.fill(top, s.tone.ground);
    s.title(
      { height: top.height - s.m * 1.4, width: top.width - s.m * 1.4, x: side + s.m * 0.7, y: s.m * 0.6 },
      { face: s.face("headline", 400, -0.02), leading: 1.1, most: 0.1 }
    );
    const box = { height: s.h - top.height, width: top.width, x: side, y: top.height };
    s.picture(box, () => {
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
    const box = { height: s.h, width: side, x: s.w - side, y: 0 };
    s.fill(box, hot.ground);
    const lines = spokes(box.width, box.height, s.ask.drawing + 1);
    s.path(box, lines.many, hot.words);
    s.path(box, lines.few, hot.pop);
    const top = photo ? s.h * 0.34 : 0;
    if (photo) {
      const at = { height: top, width: s.w - side, x: 0, y: 0 };
      s.fill(at, hot.ground);
      s.picture(
        at,
        () => s.draw(at, FINE, hot, 1),
        { filter: oneColor(s.ask.ink, hot.ground) }
      );
    }
    const width = s.w - side - s.m * 2;
    const y = top + (photo ? s.m * 0.9 : s.h * 0.3);
    const label = s.label({ width, x: s.m, y }, { color: words, upper: true });
    const foot = s.title(
      { height: s.h * 0.32, width, x: s.m, y: label + s.smallSize * 0.6 },
      { color: words, face: s.face("body", 700, -0.035), leading: 1.02, most: 0.105 }
    );
    if (!s.wide) {
      s.body({ width, x: s.m, y: foot + s.m * 0.6 }, { color: words, size: s.u * 0.029 });
    }
    s.logo({ foot: s.h - s.m, x: s.m }, { ground, width: 0.2 });
  },
  id: photo ? "strip-photo" : "strip",
  label: photo ? "One-color photo and lines" : "Lines down the side",
  picture: photo ? "photo" : "none",
});

// ---- Crossing lines: a marker where two of them meet.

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
      s.flat({ ...box, height: box.height * 0.86, y: y + box.height * 0.07 }, tone);
    });
    cross(s, x, y, s.tone.pop);
    const foot = s.title(
      { height: y - s.m * (s.wide ? 2 : 3.4), width: x - s.m * 1.8, x: s.m, y: s.m },
      { face: s.face("body", 500, -0.03), leading: 1.08, most: 0.084 }
    );
    if (!s.wide) {
      s.body({ width: x - s.m * 2, x: s.m, y: foot + s.m * 0.5 }, { size: s.u * 0.027 });
    }
    s.logo({ foot: s.h - s.m * 0.8, x: (s.w + x) / 2 }, { align: "center", width: 0.17 });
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
      { height: s.h - y - s.m * 1.5, width: s.w - x - s.m * 1.6, x: x + s.m * 0.7, y: y + s.m * 0.6 },
      { face: s.face("body", 500, -0.03), leading: 1.08, most: 0.078 }
    );
    s.logo({ foot: s.m * 0.8 + s.u * 0.04, x: x / 2 }, { align: "center", width: 0.15 });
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
      { height: s.h - label - s.m * 1.3, width: x - s.m * 1.8, x: s.m, y: label + s.smallSize * 0.5 },
      { face: s.face("body", 500, -0.03), leading: 1.08, most: 0.075 }
    );
  },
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
      { height: y1 - s.m * 1.1, width: x2 - x1 - s.m, x: x1 + s.m * 0.5, y: s.m * 0.7 },
      { face: s.face("body", 500, -0.03), leading: 1.08, most: 0.062 }
    );
    const gap = s.u * 0.035;
    const box = { height: y2 - y1 - gap * 2, width: x2 - x1 - gap * 2, x: x1 + gap, y: y1 + gap };
    s.picture(box, () => s.draw(box, FINE, s.tone, 6));
    s.logo({ foot: s.h - s.m * 0.8, x: x2 - gap }, { align: "right", width: 0.17 });
  },
  id: "framed",
  label: "Framed by lines",
  picture: "photo",
};

export const LINE_THEMES: readonly CoverTheme[] = [
  {
    about: "A statement in serif type, and one fine drawing under it",
    bare: (s, layout) => {
      s.fill(s.all, s.tone.ground);
      s.draw(
        layout.id === "drawing-first" ? s.all : inset(s.all, s.m * 1.6),
        FINE
      );
    },
    id: "line-study",
    layouts: [study, studyBleed, studyQuote],
    look: LINE_LOOK,
    name: "Line study",
  },
  {
    about: "Even lines that thicken into a sign: a page, a tick, a table",
    bare: (s) => {
      s.fill(s.all, s.tone.ground);
      s.draw(s.all, WOVEN);
    },
    id: "woven",
    layouts: [woven("foot"), woven("top"), wovenSide, wovenPlain],
    look: LINE_LOOK,
    name: "Woven",
  },
  {
    about: "One very simple drawing, and a few words at the foot",
    bare: (s, layout) => {
      const tone = s.at(layout.id === "light" ? 1 : 0);
      s.fill(s.all, tone.ground);
      s.draw(inset(s.all, s.m * 2), PLAIN, tone);
    },
    id: "one-line",
    layouts: [
      simple(1, "light", "On the light ground"),
      simple(0, "color", "On a color"),
    ],
    look: LINE_LOOK,
    name: "One line",
  },
  {
    about: "Ruled like a report, with one picture and a strip of lines",
    bare: (s) => {
      const side = s.w * (s.wide ? 0.2 : 0.24);
      const cut = s.h * 0.62;
      const hot = s.at(2);
      s.fill(s.all, s.tone.ground);
      const band = { height: s.h, width: side, x: s.w - side, y: 0 };
      s.fill(band, hot.ground);
      s.path(band, spokes(band.width, band.height, s.ask.drawing + 1).many, hot.words);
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
    id: "report",
    layouts: [report, ruled, column, strip(true), strip(false)],
    look: "A bold flat illustration of one object, in large simple shapes with clean edges. No shading or texture.",
    name: "Report",
  },
  {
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
    id: "crossing",
    layouts: [crossing, crossingColumn, crossingFull, crossingFrame],
    look: "A natural editorial photograph of people at work with papers and drafts, in even daylight, with one clear subject.",
    name: "Crossing",
  },
];
