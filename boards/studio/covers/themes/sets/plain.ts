import type { CoverTheme, ThemeLayout } from "../coverTheme";
import { FINE } from "../linework";
import { THEME_LOOKS } from "../themeLooks";
import type { ThemeSheet } from "../themeSheet";
import { inset, titleAndBody } from "./shared";

// Flat color, tight type, and a lot of room.

const tight = (s: ThemeSheet) => s.face("headline", 600, -0.035);

const plainArt: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const foot = s.title(
      {
        height: s.h * (s.wide ? 0.6 : 0.34),
        width: s.wide ? s.w * 0.5 : s.w - s.m * 2,
        x: s.m,
        y: s.m * 0.8,
      },
      { face: tight(s), leading: 1.02, most: 0.115 }
    );
    const box = s.wide
      ? { height: s.h * 0.84, width: s.w * 0.44, x: s.w * 0.53, y: s.h * 0.08 }
      : {
          height: s.h - foot - s.m * 2.6,
          width: s.w * 0.88,
          x: s.w * 0.06,
          y: foot + s.m * 0.4,
        };
    s.picture(box, () => s.flat(box), { fit: "contain" });
    s.logo({ foot: s.h - s.m, x: s.m }, { width: 0.2 });
  },
  id: "drawing",
  label: "Words and a flat picture",
  picture: "flat",
};

const plainSmall: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const inner = s.w - s.m * 2;
    const pic = s.wide ? s.h * 0.5 : inner * 0.47;
    const x = s.w - s.m - pic;
    const box = { height: pic * 1.18, width: pic, x, y: s.m };
    s.picture(box, () => {
      s.fill(box, s.at(1).ground);
      s.flat(
        { ...box, height: box.height * 0.8, y: box.y + box.height * 0.1 },
        s.at(1)
      );
    });
    const words = {
      height: s.h * (s.wide ? 0.66 : 0.56),
      width: x - s.m * 1.6,
      x: s.m,
      y: s.m * 0.85,
    };
    const look = { face: tight(s), leading: 1.06, most: s.wide ? 0.1 : 0.084 };
    if (s.wide) {
      titleAndBody(s, words, look);
    } else {
      s.title(words, look);
      s.body(
        { width: pic, x, y: s.m * 1.6 + box.height },
        { size: s.u * 0.026 }
      );
    }
    s.logo({ foot: s.h - s.m, x: s.m }, { width: s.wide ? 0.34 : 0.46 });
  },
  id: "small-photo",
  label: "A small photo",
  picture: "photo",
};

const plainPhoto: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const inner = s.w - s.m * 2;
    const box = s.wide
      ? { height: s.h - s.m * 2, width: s.w * 0.5, x: s.w * 0.5 - s.m, y: s.m }
      : { height: s.h * 0.54, width: inner, x: s.m, y: s.m };
    s.picture(box, () => {
      s.fill(box, s.at(3).ground);
      s.draw(box, FINE, s.at(3), 1);
    });
    const y = s.wide ? s.m * 0.85 : s.m * 1.6 + box.height;
    s.title(
      {
        height: s.h - y - s.m * 3,
        width: s.wide ? box.x - s.m * 2 : inner * 0.9,
        x: s.m,
        y,
      },
      { face: tight(s), leading: 1.06, most: s.wide ? 0.1 : 0.07 }
    );
    s.logo(
      { foot: s.h - s.m, x: s.wide ? s.m : s.w - s.m },
      { align: s.wide ? "left" : "right", width: 0.22 }
    );
    if (!s.wide) {
      s.label(
        { width: inner * 0.5, x: s.m, y: s.h - s.m - s.smallSize * 1.2 },
        { face: s.face("body", 500) }
      );
    }
  },
  id: "photo",
  label: "Photo over words",
  picture: "photo",
};

const plainWords: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const width = s.w - s.m * 2;
    s.title(
      {
        height: s.h * 0.62,
        width: width * (s.wide ? 0.78 : 0.94),
        x: s.m,
        y: s.m * 0.8,
      },
      { face: tight(s), leading: 1, most: 0.15 }
    );
    s.logo({ foot: s.h - s.m, x: s.m }, { width: 0.2 });
    s.label(
      {
        width: width * 0.5,
        x: s.m + width * 0.5,
        y: s.h - s.m - s.smallSize * 1.2,
      },
      { align: "right", face: s.face("body", 500) }
    );
  },
  id: "words",
  label: "Words alone",
  picture: "none",
};

export const plainTheme: CoverTheme = {
  ...THEME_LOOKS.plain,
  about: "Flat color, tight type, one picture, and a lot of room",
  bare: (s, layout) => {
    s.fill(s.all, s.tone.ground);
    const gap = layout.picture === "photo" ? s.m : s.m * 1.8;
    const box = {
      height: s.h - gap * 2,
      width: s.w - gap * 2,
      x: gap,
      y: gap,
    };
    if (layout.picture === "photo" && s.ask.image) {
      s.picture(box, () => undefined);
      return;
    }
    s.picture(box, () => s.flat(box), { fit: "contain" });
  },
  first: 2,
  id: "plain",
  layouts: [plainArt, plainSmall, plainPhoto, plainWords],
  name: "Plain",
  spread: {
    art: (s, box) => {
      s.picture(box, () => {
        s.fill(box, s.at(1).ground);
        const on = s.bleed(box);
        s.flat(inset(on, Math.min(on.height, on.width) * 0.1), s.at(1));
      });
    },
    edge: false,
    head: (s) => ({ face: tight(s), leading: 1.03 }),
  },
};
