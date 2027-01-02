import type { CoverTheme, ThemeLayout } from "../coverTheme";
import { bars } from "../flatArt";
import { FINE } from "../linework";
import { THEME_LOOKS } from "../themeLooks";
import type { ThemeSheet } from "../themeSheet";

// Light serif type, and bars that start further along each row.

const light = (s: ThemeSheet) => s.face("headline", 300, -0.035);

const stepped = (
  s: ThemeSheet,
  on: { height: number; width: number; x: number; y: number },
  rows: number
): void => {
  const box = s.bleed(on);
  const a = s.at(1);
  const b = s.at(4);
  const made = bars(box.width, box.height, rows);
  const own = [a, b, s.at(2)].filter((t) => t.ground !== s.tone.ground);
  made.forEach((row, i) => {
    s.path(box, row.bar, own[i % 2]?.ground ?? a.ground);
    s.path(
      box,
      row.head,
      s.tone.pop === own[i % 2]?.ground ? s.ask.ink : s.tone.pop
    );
  });
};

const stepsBars: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.tone.ground);
    const width = (s.w - s.m * 2) * (s.wide ? 0.62 : 1);
    s.title(
      { height: s.h * 0.4, width, x: s.m, y: s.m * 0.8 },
      { face: light(s), leading: 1.06, most: 0.13 }
    );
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
    const look = {
      ...(s.wide ? {} : center),
      face: light(s),
      leading: 1.08,
      most: 0.115,
    };
    // Two blocks behind the photo, one a step above the other.
    const [low, high] = s.wide
      ? [
          {
            height: s.h * 0.34,
            width: s.w * 0.34,
            x: s.w * 0.42,
            y: s.h * 0.66,
          },
          {
            height: s.h * 0.66,
            width: s.w * 0.24,
            x: s.w * 0.76,
            y: s.h * 0.34,
          },
        ]
      : [
          { height: s.h * 0.2, width: s.w / 2, x: 0, y: s.h * 0.8 },
          { height: s.h * 0.34, width: s.w / 2, x: s.w / 2, y: s.h * 0.66 },
        ];
    s.fill(low, s.at(4).ground);
    s.fill(high, s.at(1).ground);
    const pic = s.wide
      ? { height: s.h * 0.64, width: s.w * 0.42, x: s.w * 0.5, y: s.h * 0.18 }
      : {
          height: s.h * 0.45,
          width: s.w - s.m * 3,
          x: s.m * 1.5,
          y: s.h * 0.45,
        };
    s.logo(
      s.wide
        ? { foot: s.h - s.m, x: s.m }
        : { foot: s.m + s.u * 0.045, x: s.w / 2 },
      { align: s.wide ? "left" : "center", width: 0.16 }
    );
    s.title(
      s.wide
        ? { height: s.h * 0.6, width: s.w * 0.42, x: s.m, y: s.m * 0.8 }
        : {
            height: s.h * 0.24,
            width: s.w - s.m * 3,
            x: s.m * 1.5,
            y: s.m * 2.5,
          },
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
    const foot = s.title(
      {
        height: s.h * 0.4,
        width: width * (s.wide ? 0.7 : 1),
        x: s.m,
        y: s.m * 0.8,
      },
      { face: light(s), leading: 1.06, most: 0.15 }
    );
    const label = s.label(
      { width, x: s.m, y: foot + s.m * 1.2 },
      { face: s.face("body", 500), size: s.u * 0.03 }
    );
    s.body(
      { width: width * (s.wide ? 0.5 : 0.8), x: s.m, y: label + s.m * 0.3 },
      { size: s.u * 0.032 }
    );
    const tall = s.h * 0.09;
    stepped(s, { height: tall, width: s.w, x: 0, y: s.h - tall }, 2);
  },
  id: "note",
  label: "Words and a low step",
  picture: "none",
};

export const stepsTheme: CoverTheme = {
  ...THEME_LOOKS.steps,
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
  name: "Steps",
  spread: {
    art: (s, box) => s.picture(box, () => stepped(s, box, 5)),
    edge: true,
    head: (s) => ({ face: light(s), leading: 1.06 }),
  },
};
