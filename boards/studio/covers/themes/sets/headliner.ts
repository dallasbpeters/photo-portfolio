import type { CoverTheme, ThemeLayout } from "../coverTheme";
import { FINE } from "../linework";
import { THEME_LOOKS } from "../themeLooks";
import type { ThemeSheet } from "../themeSheet";

// Huge serif type, with something standing under it.

/** Whether a line may have letters that hang below it. */
const TAILS = /[gjpqyQ,;]/;

const huge = (s: ThemeSheet) => s.face("headline", 800, -0.045);

/** The label and the name, small, along the top. */
const topLine = (s: ThemeSheet, color = s.tone.words): void => {
  const width = s.w - s.m * 2;
  s.lines({ width, x: s.m, y: s.m * 0.62 }, [s.ask.name], {
    align: "right",
    color,
    face: s.face("body", 500),
    size: s.smallSize * 1.1,
  });
};

const inFront: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    topLine(s);
    if (s.wide) {
      s.title(
        { height: s.h * 0.66, width: s.w * 0.5, x: s.m, y: s.h * 0.14 },
        { face: huge(s), leading: 0.9, most: 0.34 }
      );
      const box = {
        height: s.h * 0.84,
        width: s.w * 0.4,
        x: s.w * 0.55,
        y: s.h * 0.1,
      };
      s.picture(box, () => s.flat(box), { fit: "contain" });
    } else {
      const foot = s.title(
        {
          height: s.h * 0.46,
          width: s.w - s.m * 1.6,
          x: s.m * 0.8,
          y: s.h * 0.085,
        },
        { align: "center", face: huge(s), leading: 0.9, most: 0.3 }
      );
      // Close under the words and never over them: a letter that loses its
      // foot or its tail is a different letter.
      const tail = TAILS.test(s.ask.words.headline) ? 0.045 : 0.005;
      const y = foot + s.u * tail;
      const box = {
        height: s.h - s.m - y,
        width: s.w * 0.86,
        x: s.w * 0.07,
        y,
      };
      s.picture(box, () => s.flat(box), { fit: "contain" });
    }
    s.pill(
      s.wide
        ? { x: s.m, y: s.h - s.m * 1.9 }
        : { x: s.w / 2, y: s.h - s.m * 1.9 },
      {
        align: s.wide ? "left" : "center",
        ground: s.tone.words,
        turn: -3,
        words: s.tone.ground,
      }
    );
  },
  id: "in-front",
  label: "With a picture",
  picture: "cutout",
};

const wordsAlone: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    topLine(s);
    const width = s.w - s.m * 2;
    const foot = s.title(
      {
        height: s.h * 0.56,
        width: width * (s.wide ? 0.8 : 1),
        x: s.m,
        y: s.h * 0.15,
      },
      { face: huge(s), leading: 0.92, most: s.wide ? 0.24 : 0.2 }
    );
    s.body(
      { width: width * (s.wide ? 0.46 : 0.78), x: s.m, y: foot + s.m },
      { face: s.face("body", 500, -0.01), size: s.u * 0.036 }
    );
  },
  id: "words",
  label: "Words alone",
  picture: "none",
};

const overPhoto: ThemeLayout = {
  build: (s) => {
    const tone = s.at(3);
    s.fill(s.all, tone.ground);
    s.picture(s.all, () => s.draw(s.all, FINE, tone, 2));
    // A flat veil, so the words can be read over the lightest photo.
    s.veil(s.all, s.ask.ink, 0.55);
    topLine(s, s.ask.paper);
    const look = {
      align: "center" as const,
      face: huge(s),
      leading: 0.9,
      most: 0.27,
    };
    const box = {
      height: s.h * 0.44,
      width: s.w - s.m * 1.4,
      x: s.m * 0.7,
      y: 0,
    };
    s.title(
      { ...box, y: s.h - s.m * 2.6 - s.titleHeight(box, look) },
      { ...look, color: s.ask.paper }
    );
    s.pill(
      { x: s.w / 2, y: s.h - s.m * 1.8 },
      { align: "center", ground: s.tone.ground, words: s.tone.words }
    );
  },
  id: "over-photo",
  label: "Across a photo",
  picture: "photo",
};

const center: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    topLine(s);
    const look = {
      align: "center" as const,
      face: huge(s),
      leading: 0.94,
      most: 0.13,
    };
    const width = s.w - s.m * 3;
    const box = { height: s.h * 0.5, width, x: s.m * 1.5, y: 0 };
    const tall = s.titleHeight(box, look);
    const text = { face: s.face("body", 500, -0.01), size: s.u * 0.034 };
    const under = s.w * (s.wide ? 0.4 : 0.66);
    const y = (s.h - tall - s.m * 0.95 - s.bodyHeight(under, text)) / 2;
    const foot = s.title({ ...box, y }, look);
    s.body(
      { width: under, x: (s.w - under) / 2, y: foot + s.m * 0.95 },
      { ...text, align: "center" }
    );
  },
  id: "center",
  label: "Small and centered",
  picture: "none",
};

export const headlinerTheme: CoverTheme = {
  ...THEME_LOOKS.headliner,
  about: "Huge serif words, with a picture standing under them",
  bare: (s, layout) => {
    s.fill(s.all, s.tone.ground);
    if (layout.picture === "photo" && s.ask.image) {
      s.picture(s.all, () => undefined);
      return;
    }
    const box = {
      height: s.h - s.m * 3,
      width: s.w - s.m * 3,
      x: s.m * 1.5,
      y: s.m * 1.5,
    };
    s.picture(box, () => s.flat(box), { fit: "contain" });
  },
  id: "headliner",
  layouts: [inFront, wordsAlone, overPhoto, center],
  name: "Headliner",
  spread: {
    art: (s, box) => s.picture(box, () => s.flat(box), { fit: "contain" }),
    edge: false,
    head: (s) => ({ face: huge(s), leading: 0.94 }),
  },
};
