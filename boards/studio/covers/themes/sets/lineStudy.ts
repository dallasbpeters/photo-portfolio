import type { CoverTheme, ThemeLayout } from "../coverTheme";
import { FINE } from "../linework";
import type { ThemeSheet } from "../themeSheet";
import { inset, titleAndBody } from "./shared";

// A statement, and one fine drawing under it.

/** A name and a topic along the foot, as on the back of a book. */
const footer = (s: ThemeSheet, x = s.m, width = s.w - s.m * 2): void => {
  const logo = 0.17;
  // In a narrow column the label makes way for the logo.
  const room = Math.min(width * 0.6, width - s.u * logo - s.m * 0.5);
  s.logo({ foot: s.h - s.m, x }, { width: logo });
  s.label(
    {
      width: room,
      x: x + width - room,
      y: s.h - s.m - s.smallSize * 1.2,
    },
    { align: "right" }
  );
};

const studyFace = (s: ThemeSheet) => s.face("headline", 600, -0.02);

const study: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    if (s.wide) {
      const half = (s.w - s.m * 3) / 2;
      titleAndBody(
        s,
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
    titleAndBody(
      s,
      { height: top - s.m, width: inner, x: s.m, y: s.m * 0.9 },
      { face: studyFace(s), leading: 1.14, most: 0.092 }
    );
    s.draw(
      {
        height: s.h * 0.86 - top - s.m,
        width: inner,
        x: s.m,
        y: top + s.m * 0.7,
      },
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

export const lineStudyTheme: CoverTheme = {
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
  name: "Line study",
  spread: {
    art: (s, box) => s.draw(box, FINE),
    edge: false,
    head: (s) => ({ face: studyFace(s), leading: 1.1 }),
  },
};
