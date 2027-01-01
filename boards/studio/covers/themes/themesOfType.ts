import type { CoverTheme, ThemeLayout } from "./coverTheme";
import { bars, grain } from "./flatArt";
import { FINE } from "./linework";
import type { ThemeSheet } from "./themeSheet";

/** The themes led by their type, by flat color, or by a photo. */

const FLAT_LOOK =
  "A bold flat illustration of one object, in large simple shapes with clean edges and solid colors. No shading, outline or texture.";
const PHOTO_LOOK =
  "A natural editorial photograph of people at work with papers and drafts, in even daylight, with one clear subject.";

// ---- Headliner: huge serif type, with something standing in front of it.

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
        { height: s.h * 0.66, width: s.w * 0.52, x: s.m, y: s.h * 0.14 },
        { face: huge(s), leading: 0.9, most: 0.34 }
      );
      const box = { height: s.h * 0.86, width: s.w * 0.44, x: s.w * 0.54, y: s.h * 0.12 };
      s.picture(box, () => s.flat(box), { fit: "contain" });
    } else {
      const foot = s.title(
        { height: s.h * 0.46, width: s.w - s.m * 1.6, x: s.m * 0.8, y: s.h * 0.085 },
        { align: "center", face: huge(s), leading: 0.9, most: 0.3 }
      );
      // Over the foot of the last line, so every word can still be read.
      const y = foot - s.u * 0.04;
      const box = { height: s.h - s.m - y, width: s.w * 0.86, x: s.w * 0.07, y };
      s.picture(box, () => s.flat(box), { fit: "contain" });
    }
    s.pill(
      s.wide ? { x: s.m, y: s.h - s.m * 1.9 } : { x: s.w / 2, y: s.h - s.m * 1.9 },
      {
        align: s.wide ? "left" : "center",
        ground: s.tone.words,
        turn: -3,
        words: s.tone.ground,
      }
    );
  },
  id: "in-front",
  label: "Something in front",
  picture: "cutout",
};

const wordsAlone: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    topLine(s);
    const width = s.w - s.m * 2;
    const foot = s.title(
      { height: s.h * 0.56, width: width * (s.wide ? 0.8 : 1), x: s.m, y: s.h * 0.15 },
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
    topLine(s, s.ask.paper);
    const look = { align: "center" as const, face: huge(s), leading: 0.9, most: 0.27 };
    const box = { height: s.h * 0.44, width: s.w - s.m * 1.4, x: s.m * 0.7, y: 0 };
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
    const look = { align: "center" as const, face: huge(s), leading: 0.94, most: 0.13 };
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

// ---- Almanac: bookish capitals, grain in two colors, turned labels.

const caps = (s: ThemeSheet) => s.face("headline", 500, -0.005);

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
    s.path(s.all, grain(Math.round(s.w), Math.round(s.h), s.ask.drawing + 1), s.under().ground);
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
    const pic = { height: side, width: side, x: (s.w - side) / 2, y: (s.h - side) / 2 };
    s.picture(pic, () => {
      s.fill(pic, s.at(2).ground);
      s.flat({ ...pic, height: side * 0.9, width: side * 0.9, x: pic.x + side * 0.05, y: pic.y + side * 0.05 }, s.at(2));
    });
  },
  id: "framed",
  label: "Picture between the words",
  picture: "photo",
};

const almanacGrain: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    s.path(s.all, grain(Math.round(s.w), Math.round(s.h), s.ask.drawing + 4), s.under().ground);
    const look = {
      align: "center" as const,
      face: caps(s),
      leading: 1.04,
      most: 0.115,
      upper: true,
    };
    const box = { height: s.h * 0.6, width: s.w - s.m * 2.4, x: s.m * 1.2, y: 0 };
    s.title({ ...box, y: (s.h - s.titleHeight(box, look)) / 2 }, look);
    s.label({ width: s.w, x: 0, y: s.m * 0.8 }, { align: "center", upper: true });
    s.logo({ foot: s.h - s.m, x: s.w / 2 }, { align: "center", plate: true, width: 0.17 });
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
    const look = { align: "center" as const, face: s.face("headline", 500, -0.02), leading: 1.1, most: 0.085 };
    const box = { height: words.height * 0.5, width: words.width - s.m * 2.4, x: s.m * 1.2, y: 0 };
    s.label({ width: words.width, x: 0, y: s.m * 0.8 }, { align: "center", upper: true });
    s.title({ ...box, y: (words.height - s.titleHeight(box, look)) / 2 }, look);
    s.logo({ foot: words.height - s.m * 0.7, x: words.width / 2 }, { align: "center", width: 0.16 });
    s.picture(pic, () => {
      s.fill(pic, s.at(1).ground);
      s.flat({ ...pic, height: pic.height * 0.84, y: pic.y + pic.height * 0.08 }, s.at(1));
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
    const look = { align: "center" as const, color: tone.words, face: s.face("headline", 500, -0.02), leading: 1.08, most: 0.095 };
    const foot = s.title({ height: s.h * 0.26, width: s.w - s.m * 4, x: s.m * 2, y: s.m * 0.8 }, look);
    const box = { height: s.h - foot - s.m * 3.2, width: s.w * 0.62, x: s.w * 0.19, y: foot + s.m * 0.8 };
    s.picture(box, () => s.flat(box, tone), { fit: "contain" });
    s.logo({ foot: s.h - s.m * 0.8, x: s.w / 2 }, { align: "center", ground: tone.ground, width: 0.2 });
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
    const look = { align: "center" as const, face: s.face("headline", 400, -0.005), leading: 1.42, size: s.u * 0.047 };
    s.label({ width: s.w, x: 0, y: s.m * 0.8 }, { align: "center", upper: true });
    if (!s.ask.words.body.trim()) {
      const box = { height: s.h * 0.6, width, x: (s.w - width) / 2, y: 0 };
      s.title({ ...box, y: (s.h - s.titleHeight(box, look)) / 2 }, { ...look, leading: 1.1, most: 0.1 });
    }
    s.body({ width, x: (s.w - width) / 2, y: (s.h - s.bodyHeight(width, look)) / 2 }, look);
    s.logo({ foot: s.h - s.m * 0.8, x: s.w / 2 }, { align: "center", width: 0.17 });
  },
  id: "passage",
  label: "A longer passage",
  picture: "none",
};

// ---- Plain: flat color, tight type, and a lot of room.

const tight = (s: ThemeSheet) => s.face("body", 600, -0.045);

const plainArt: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const foot = s.title(
      { height: s.h * (s.wide ? 0.6 : 0.34), width: s.wide ? s.w * 0.5 : s.w - s.m * 2, x: s.m, y: s.m * 0.8 },
      { face: tight(s), leading: 1.02, most: 0.115 }
    );
    const box = s.wide
      ? { height: s.h * 0.84, width: s.w * 0.44, x: s.w * 0.53, y: s.h * 0.08 }
      : { height: s.h - foot - s.m * 2.6, width: s.w * 0.88, x: s.w * 0.06, y: foot + s.m * 0.4 };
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
      s.flat({ ...box, height: box.height * 0.8, y: box.y + box.height * 0.1 }, s.at(1));
    });
    s.title(
      { height: s.h * 0.56, width: x - s.m * 1.6, x: s.m, y: s.m * 0.85 },
      { face: tight(s), leading: 1.06, most: s.wide ? 0.1 : 0.084 }
    );
    s.body({ width: pic, x, y: s.m * 1.6 + box.height }, { size: s.u * 0.026 });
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
      { height: s.h - y - s.m * 3, width: s.wide ? box.x - s.m * 2 : inner * 0.9, x: s.m, y },
      { face: tight(s), leading: 1.06, most: s.wide ? 0.1 : 0.07 }
    );
    s.logo({ foot: s.h - s.m, x: s.wide ? s.m : s.w - s.m }, { align: s.wide ? "left" : "right", width: 0.22 });
    if (!s.wide) {
      s.label({ width: inner * 0.5, x: s.m, y: s.h - s.m - s.smallSize * 1.2 }, { face: s.face("body", 500) });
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
      { height: s.h * 0.62, width: width * (s.wide ? 0.78 : 0.94), x: s.m, y: s.m * 0.8 },
      { face: tight(s), leading: 1, most: 0.15 }
    );
    s.logo({ foot: s.h - s.m, x: s.m }, { width: 0.2 });
    s.label({ width: width * 0.5, x: s.m + width * 0.5, y: s.h - s.m - s.smallSize * 1.2 }, { align: "right", face: s.face("body", 500) });
  },
  id: "words",
  label: "Words alone",
  picture: "none",
};

// ---- Panel: a photo, and one block of solid color.

const panelCorner: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.at(3).ground);
    s.picture(s.all, () => s.draw(s.all, FINE, s.at(3), 3));
    const box = { height: s.h * (s.wide ? 0.74 : 0.66), width: s.w * (s.wide ? 0.48 : 0.68), x: 0, y: 0 };
    s.fill(box, s.tone.ground);
    const label = s.label({ width: box.width - s.m * 2, x: s.m, y: s.m });
    s.title(
      { height: box.height - label - s.m * 2.4, width: box.width - s.m * 1.8, x: s.m, y: label + s.m * 0.9 },
      { face: s.face("body", 600, -0.025), leading: 1.12, most: 0.08 }
    );
    s.logo({ foot: box.height - s.m * 0.8, x: s.m }, { width: 0.18 });
  },
  id: "corner",
  label: "Color over one corner",
  picture: "photo",
};

const panelTop: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const cut = s.wide ? s.w * 0.46 : s.h * 0.52;
    const pic = s.wide
      ? { height: s.h, width: s.w - cut, x: cut, y: 0 }
      : { height: s.h - cut, width: s.w, x: 0, y: cut };
    s.picture(pic, () => {
      s.fill(pic, s.at(3).ground);
      s.draw(pic, FINE, s.at(3));
    });
    const [width, height] = s.wide ? [cut, s.h] : [s.w, cut];
    s.title(
      { height: height - s.m * 3.4, width: width - s.m * 2, x: s.m, y: s.m * 0.85 },
      { face: s.face("headline", 400, -0.03), leading: 1.08, most: 0.108 }
    );
    s.logo({ foot: height - s.m * 0.8, x: s.m }, { width: 0.18 });
    s.label({ width: width * 0.5, x: width * 0.5 - s.m, y: height - s.m * 0.8 - s.smallSize * 1.2 }, { align: "right" });
  },
  id: "block",
  label: "Color on top",
  picture: "photo",
};

const panelLow: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.at(3).ground);
    s.picture(s.all, () => s.draw(s.all, FINE, s.at(3), 5));
    const box = { height: s.h * (s.wide ? 0.5 : 0.4), width: s.w * (s.wide ? 0.56 : 0.82), x: s.w * (s.wide ? 0.44 : 0.18), y: 0 };
    box.y = s.h - box.height;
    s.fill(box, s.tone.ground);
    s.title(
      { height: box.height - s.m * 3.2, width: box.width - s.m * 2, x: box.x + s.m, y: box.y + s.m * 0.8 },
      { face: s.face("headline", 400, -0.03), leading: 1.08, most: 0.088 }
    );
    s.logo({ foot: s.h - s.m * 0.8, x: box.x + s.m }, { width: 0.18 });
  },
  id: "low",
  label: "Color at the foot",
  picture: "photo",
};

const panelWords: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const width = (s.w - s.m * 2) * (s.wide ? 0.66 : 1);
    const foot = s.title(
      { height: s.h * 0.44, width, x: s.m, y: s.m * 0.85 },
      { face: s.face("headline", 400, -0.03), leading: 1.08, most: 0.115 }
    );
    s.body({ width: width * 0.86, x: s.m, y: foot + s.m * 0.7 }, { size: s.u * 0.036 });
    s.logo({ foot: s.h - s.m, x: s.m }, { width: 0.18 });
  },
  id: "words",
  label: "Words alone",
  picture: "none",
};

// ---- Steps: light serif type, and bars that start further along each row.

const light = (s: ThemeSheet) => s.face("headline", 300, -0.035);

const stepped = (
  s: ThemeSheet,
  box: { height: number; width: number; x: number; y: number },
  rows: number
): void => {
  const a = s.at(1);
  const b = s.at(4);
  const made = bars(Math.round(box.width), Math.round(box.height), rows);
  const own = [a, b, s.at(2)].filter((t) => t.ground !== s.tone.ground);
  made.forEach((row, i) => {
    s.path(box, row.bar, own[i % 2]?.ground ?? a.ground);
    s.path(box, row.head, s.tone.pop === own[i % 2]?.ground ? s.ask.ink : s.tone.pop);
  });
};

const stepsBars: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const width = (s.w - s.m * 2) * (s.wide ? 0.62 : 1);
    s.title({ height: s.h * 0.4, width, x: s.m, y: s.m * 0.8 }, { face: light(s), leading: 1.06, most: 0.13 });
    const tall = s.h * (s.wide ? 0.42 : 0.44);
    stepped(s, { height: tall, width: s.w, x: 0, y: s.h - tall }, 5);
    s.logo({ foot: s.h - s.m * 0.8, x: s.m }, { width: 0.18 });
  },
  id: "bars",
  label: "Bars at the foot",
  picture: "none",
};

const stepsPhoto: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const center = { align: "center" as const };
    const look = { ...(s.wide ? {} : center), face: light(s), leading: 1.08, most: 0.115 };
    // Two blocks behind the photo, one a step above the other.
    const [low, high] = s.wide
      ? [
          { height: s.h * 0.34, width: s.w * 0.34, x: s.w * 0.42, y: s.h * 0.66 },
          { height: s.h * 0.66, width: s.w * 0.24, x: s.w * 0.76, y: s.h * 0.34 },
        ]
      : [
          { height: s.h * 0.2, width: s.w / 2, x: 0, y: s.h * 0.8 },
          { height: s.h * 0.34, width: s.w / 2, x: s.w / 2, y: s.h * 0.66 },
        ];
    s.fill(low, s.at(4).ground);
    s.fill(high, s.at(1).ground);
    const pic = s.wide
      ? { height: s.h * 0.64, width: s.w * 0.42, x: s.w * 0.5, y: s.h * 0.18 }
      : { height: s.h * 0.45, width: s.w - s.m * 3, x: s.m * 1.5, y: s.h * 0.45 };
    s.logo(
      s.wide ? { foot: s.h - s.m, x: s.m } : { foot: s.m + s.u * 0.045, x: s.w / 2 },
      { align: s.wide ? "left" : "center", width: 0.16 }
    );
    s.title(
      s.wide
        ? { height: s.h * 0.6, width: s.w * 0.42, x: s.m, y: s.m * 0.8 }
        : { height: s.h * 0.24, width: s.w - s.m * 3, x: s.m * 1.5, y: s.m * 2.5 },
      look
    );
    s.picture(pic, () => {
      const tone = s.at(3);
      s.fill(pic, tone.ground);
      s.draw(pic, FINE, tone, 4);
    });
  },
  id: "photo",
  label: "Photo on the steps",
  picture: "photo",
};

const stepsNote: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const width = s.w - s.m * 2;
    const foot = s.title({ height: s.h * 0.4, width: width * (s.wide ? 0.7 : 1), x: s.m, y: s.m * 0.8 }, { face: light(s), leading: 1.06, most: 0.15 });
    const label = s.label({ width, x: s.m, y: foot + s.m * 1.2 }, { face: s.face("body", 500), size: s.u * 0.03 });
    s.body({ width: width * (s.wide ? 0.5 : 0.8), x: s.m, y: label + s.m * 0.3 }, { size: s.u * 0.032 });
    const tall = s.h * 0.09;
    stepped(s, { height: tall, width: s.w, x: 0, y: s.h - tall }, 2);
  },
  id: "note",
  label: "Words and a low step",
  picture: "none",
};

export const TYPE_THEMES: readonly CoverTheme[] = [
  {
    about: "Huge serif words, with a cutout standing in front of them",
    bare: (s, layout) => {
      s.fill(s.all, s.tone.ground);
      if (layout.picture === "photo" && s.ask.image) {
        s.picture(s.all, () => undefined);
        return;
      }
      const box = { height: s.h - s.m * 3, width: s.w - s.m * 3, x: s.m * 1.5, y: s.m * 1.5 };
      s.picture(box, () => s.flat(box), { fit: "contain" });
    },
    id: "headliner",
    layouts: [inFront, wordsAlone, overPhoto, center],
    look: FLAT_LOOK,
    name: "Headliner",
  },
  {
    about: "Bookish capitals, grain in two colors, turned labels",
    bare: (s, layout) => {
      s.fill(s.all, s.tone.ground);
      s.path(
        s.all,
        grain(Math.round(s.w), Math.round(s.h), s.ask.drawing + 1),
        s.under().ground
      );
      if (layout.picture === "none") {
        return;
      }
      const side = s.u * 0.62;
      const pic = { height: side, width: side, x: (s.w - side) / 2, y: (s.h - side) / 2 };
      s.picture(pic, () => {
        s.fill(pic, s.at(2).ground);
        s.flat({ height: side * 0.8, width: side * 0.8, x: pic.x + side * 0.1, y: pic.y + side * 0.1 }, s.at(2));
      });
    },
    id: "almanac",
    layouts: [almanacFrame, almanacGrain, almanacSplit, almanacPlate, almanacText],
    look: PHOTO_LOOK,
    name: "Almanac",
  },
  {
    about: "Flat color, tight type, one picture, and a lot of room",
    bare: (s, layout) => {
      s.fill(s.all, s.tone.ground);
      const gap = layout.picture === "photo" ? s.m : s.m * 1.8;
      const box = { height: s.h - gap * 2, width: s.w - gap * 2, x: gap, y: gap };
      if (layout.picture === "photo" && s.ask.image) {
        s.picture(box, () => undefined);
        return;
      }
      s.picture(box, () => s.flat(box), { fit: "contain" });
    },
    id: "plain",
    layouts: [plainArt, plainSmall, plainPhoto, plainWords],
    look: FLAT_LOOK,
    name: "Plain",
  },
  {
    about: "A photo, and one block of solid color over it",
    bare: (s) => {
      s.fill(s.all, s.at(3).ground);
      s.picture(s.all, () => s.draw(s.all, FINE, s.at(3), 3));
      const [height, width] = [s.h * 0.3, s.w * (s.wide ? 0.24 : 0.38)];
      s.fill({ height, width, x: 0, y: 0 }, s.tone.ground);
      s.logo({ foot: height - s.m * 0.8, x: s.m * 0.8 }, { width: 0.18 });
    },
    id: "panel",
    layouts: [panelCorner, panelTop, panelLow, panelWords],
    look: PHOTO_LOOK,
    name: "Panel",
  },
  {
    about: "Light serif words, and bars that step along the foot",
    bare: (s, layout) => {
      s.fill(s.all, s.tone.ground);
      const made = Math.round(s.h / (s.u * 0.115));
      stepped(s, s.all, made);
      if (layout.picture === "photo" && s.ask.image) {
        const gap = s.m * 2;
        s.picture(
          { height: s.h - gap * 2, width: s.w - gap * 2, x: gap, y: gap },
          () => undefined
        );
      }
    },
    id: "steps",
    layouts: [stepsBars, stepsPhoto, stepsNote],
    look: PHOTO_LOOK,
    name: "Steps",
  },
];
