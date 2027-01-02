import type { CoverTheme, ThemeLayout } from "../coverTheme";
import { grain } from "../flatArt";
import { THEME_LOOKS } from "../themeLooks";
import type { ThemeSheet } from "../themeSheet";
import { inset, titleAndBody } from "./shared";

// Bookish capitals, grain in two colors, turned labels.

const caps = (s: ThemeSheet) => s.face("headline", 500, -0.005);

/** Grain in another of the colors, over the whole ground. */
const wavy = (s: ThemeSheet, turn: number): void => {
  const box = s.bleed(s.all);
  s.path(
    box,
    grain(box.width, box.height, s.ask.drawing + turn),
    s.under().ground
  );
};

/** Small type up the right-hand edge. */
const upright = (s: ThemeSheet, color = s.tone.words): void => {
  const long = s.h * 0.5;
  const size = s.smallSize * 0.95;
  s.lines(
    { width: long, x: s.w - s.m * 0.72 - long / 2, y: s.h / 2 - size },
    [s.ask.words.label],
    {
      align: "center",
      color,
      face: s.face("mono", 400),
      size,
      slot: "label",
      turn: 90,
      upper: true,
    }
  );
};

/** A title in two halves, one at each end of the cover. */
const halves = (s: ThemeSheet): [string, string] => {
  const words = s.ask.words.headline.split(" ");
  const at = Math.ceil(words.length / 2);
  return [words.slice(0, at).join(" "), words.slice(at).join(" ")];
};

const almanacFrame: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    wavy(s, 1);
    const [first, last] = halves(s);
    const face = caps(s);
    const look = { face, leading: 1.02, most: 0.1, upper: true };
    const width = (s.w - s.m * 2) * (s.wide ? 0.5 : 0.92);
    const tall = s.h * 0.25;
    s.title({ height: tall, width, x: s.m, y: s.m * 0.8 }, look, first);
    const box = { height: tall, width, x: s.w - s.m - width, y: 0 };
    s.title(
      { ...box, y: s.h - s.m - s.titleHeight(box, look, last) },
      { ...look, align: "right" },
      last
    );
    const side = s.u * 0.4;
    const pic = {
      height: side,
      width: side,
      x: (s.w - side) / 2,
      y: (s.h - side) / 2,
    };
    s.picture(pic, () => {
      s.fill(pic, s.at(2).ground);
      s.flat(
        {
          ...pic,
          height: side * 0.9,
          width: side * 0.9,
          x: pic.x + side * 0.05,
          y: pic.y + side * 0.05,
        },
        s.at(2)
      );
    });
  },
  id: "framed",
  label: "Picture between the words",
  picture: "photo",
};

const almanacGrain: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    wavy(s, 4);
    const look = {
      align: "center" as const,
      face: caps(s),
      leading: 1.04,
      most: 0.115,
      upper: true,
    };
    const box = {
      height: s.h * 0.6,
      width: s.w - s.m * 2.4,
      x: s.m * 1.2,
      y: 0,
    };
    s.title({ ...box, y: (s.h - s.titleHeight(box, look)) / 2 }, look);
    s.label(
      { width: s.w, x: 0, y: s.m * 0.8 },
      { align: "center", upper: true }
    );
    s.logo(
      { foot: s.h - s.m, x: s.w / 2 },
      { align: "center", plate: true, width: 0.17 }
    );
  },
  id: "grain",
  label: "Words on grain",
  picture: "none",
};

const almanacSplit: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const cut = s.wide ? s.w * 0.5 : s.h * 0.5;
    const words = s.wide
      ? { height: s.h, width: cut, x: 0, y: 0 }
      : { height: cut, width: s.w, x: 0, y: 0 };
    const pic = s.wide
      ? { height: s.h, width: s.w - cut, x: cut, y: 0 }
      : { height: s.h - cut, width: s.w, x: 0, y: cut };
    const look = {
      align: "center" as const,
      face: s.face("headline", 500, -0.02),
      leading: 1.1,
      most: 0.085,
    };
    const box = {
      height: words.height * 0.5,
      width: words.width - s.m * 2.4,
      x: s.m * 1.2,
      y: 0,
    };
    s.label(
      { width: words.width, x: 0, y: s.m * 0.8 },
      { align: "center", upper: true }
    );
    titleAndBody(s, { ...box, y: 0 }, look, {
      align: "center",
      middle: (words.height - s.m * 0.9) / 2,
    });
    s.logo(
      { foot: words.height - s.m * 0.7, x: words.width / 2 },
      { align: "center", width: 0.16 }
    );
    s.picture(pic, () => {
      s.fill(pic, s.at(1).ground);
      s.flat(
        { ...pic, height: pic.height * 0.84, y: pic.y + pic.height * 0.08 },
        s.at(1)
      );
    });
  },
  id: "split",
  label: "Words over a photo",
  picture: "photo",
};

const almanacPlate: ThemeLayout = {
  build: (s) => {
    const tone = s.at(1);
    s.fill(s.all, tone.ground);
    const look = {
      align: "center" as const,
      color: tone.words,
      face: s.face("headline", 500, -0.02),
      leading: 1.08,
      most: 0.095,
    };
    const foot = s.title(
      { height: s.h * 0.26, width: s.w - s.m * 4, x: s.m * 2, y: s.m * 0.8 },
      look
    );
    const box = {
      height: s.h - foot - s.m * 3.2,
      width: s.w * 0.62,
      x: s.w * 0.19,
      y: foot + s.m * 0.8,
    };
    s.picture(box, () => s.flat(box, tone), { fit: "contain" });
    s.logo(
      { foot: s.h - s.m * 0.8, x: s.w / 2 },
      { align: "center", ground: tone.ground, width: 0.2 }
    );
    upright(s, tone.words);
  },
  id: "plate",
  label: "A plate, with turned type",
  picture: "flat",
};

const almanacText: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const width = s.w - s.m * 3.4;
    const look = {
      align: "center" as const,
      face: s.face("body", 400, -0.005),
      leading: 1.42,
      size: s.u * 0.047,
    };
    s.label(
      { width: s.w, x: 0, y: s.m * 0.8 },
      { align: "center", upper: true }
    );
    if (!s.ask.words.body.trim()) {
      const box = { height: s.h * 0.6, width, x: (s.w - width) / 2, y: 0 };
      s.title(
        { ...box, y: (s.h - s.titleHeight(box, look)) / 2 },
        {
          ...look,
          face: s.face("headline", 400, -0.005),
          leading: 1.1,
          most: 0.1,
        }
      );
    }
    s.body(
      { width, x: (s.w - width) / 2, y: (s.h - s.bodyHeight(width, look)) / 2 },
      look
    );
    s.logo(
      { foot: s.h - s.m * 0.8, x: s.w / 2 },
      { align: "center", width: 0.17 }
    );
  },
  id: "passage",
  label: "A longer passage",
  picture: "none",
};

export const almanacTheme: CoverTheme = {
  ...THEME_LOOKS.almanac,
  about: "Bookish capitals, grain in two colors, turned labels",
  bare: (s, layout) => {
    s.fill(s.all, s.tone.ground);
    wavy(s, 1);
    if (layout.picture === "none") {
      return;
    }
    const side = s.u * 0.62;
    const pic = {
      height: side,
      width: side,
      x: (s.w - side) / 2,
      y: (s.h - side) / 2,
    };
    s.picture(pic, () => {
      s.fill(pic, s.at(2).ground);
      s.flat(
        {
          height: side * 0.8,
          width: side * 0.8,
          x: pic.x + side * 0.1,
          y: pic.y + side * 0.1,
        },
        s.at(2)
      );
    });
  },
  first: 1,
  id: "almanac",
  layouts: [
    almanacFrame,
    almanacGrain,
    almanacSplit,
    almanacPlate,
    almanacText,
  ],
  name: "Almanac",
  spread: {
    art: (s, box) => {
      s.picture(box, () => {
        s.fill(box, s.at(1).ground);
        const on = s.bleed(box);
        s.flat(inset(on, Math.min(on.height, on.width) * 0.08), s.at(1));
      });
    },
    edge: true,
    head: (s) => ({ face: s.face("headline", 500, -0.02), leading: 1.08 }),
  },
};
