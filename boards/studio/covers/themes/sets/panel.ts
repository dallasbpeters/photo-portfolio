import type { CoverTheme, ThemeLayout } from "../coverTheme";
import { FINE } from "../linework";
import { THEME_LOOKS } from "../themeLooks";
import { titleAndBody } from "./shared";

// A photo, and one block of solid color.

const panelCorner: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.at(3).ground);
    s.picture(s.all, () => s.draw(s.all, FINE, s.at(3), 3));
    const box = {
      height: s.h * (s.wide ? 0.74 : 0.66),
      width: s.w * (s.wide ? 0.48 : 0.68),
      x: 0,
      y: 0,
    };
    s.fill(box, s.tone.ground);
    const label = s.label({ width: box.width - s.m * 2, x: s.m, y: s.m });
    s.title(
      {
        height: box.height - label - s.m * 2.4,
        width: box.width - s.m * 1.8,
        x: s.m,
        y: label + s.m * 0.9,
      },
      { face: s.face("headline", 600, -0.02), leading: 1.12, most: 0.08 }
    );
    s.logo({ foot: box.height - s.m * 0.8, x: s.m }, { width: 0.18 });
  },
  clear: "top left half",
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
    titleAndBody(
      s,
      {
        height: height - s.m * 3.4,
        width: width - s.m * 2,
        x: s.m,
        y: s.m * 0.85,
      },
      { face: s.face("headline", 400, -0.03), leading: 1.08, most: 0.108 }
    );
    s.logo({ foot: height - s.m * 0.8, x: s.m }, { width: 0.18 });
    s.label(
      {
        width: width - s.m * 2.5 - s.u * 0.18,
        x: s.m * 1.5 + s.u * 0.18,
        y: height - s.m * 0.8 - s.smallSize * 1.2,
      },
      { align: "right" }
    );
  },
  id: "block",
  label: "Color, then picture",
  picture: "photo",
};

const panelLow: ThemeLayout = {
  build: (s) => {
    s.fill(s.all, s.at(3).ground);
    s.picture(s.all, () => s.draw(s.all, FINE, s.at(3), 5));
    const box = {
      height: s.h * (s.wide ? 0.5 : 0.4),
      width: s.w * (s.wide ? 0.56 : 0.82),
      x: s.w * (s.wide ? 0.44 : 0.18),
      y: 0,
    };
    box.y = s.h - box.height;
    s.fill(box, s.tone.ground);
    s.title(
      {
        height: box.height - s.m * 3.2,
        width: box.width - s.m * 2,
        x: box.x + s.m,
        y: box.y + s.m * 0.8,
      },
      { face: s.face("headline", 400, -0.03), leading: 1.08, most: 0.088 }
    );
    s.logo({ foot: s.h - s.m * 0.8, x: box.x + s.m }, { width: 0.18 });
  },
  clear: "lower right",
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
    s.body(
      { width: width * 0.86, x: s.m, y: foot + s.m * 0.7 },
      { size: s.u * 0.036 }
    );
    s.logo({ foot: s.h - s.m, x: s.m }, { width: 0.18 });
  },
  id: "words",
  label: "Words alone",
  picture: "none",
};

export const panelTheme: CoverTheme = {
  ...THEME_LOOKS.panel,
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
  name: "Panel",
  spread: {
    art: (s, box) => {
      s.fill(box, s.at(3).ground);
      s.picture(box, () => s.draw(box, FINE, s.at(3), 1));
    },
    edge: true,
    head: (s) => ({ face: s.face("headline", 400, -0.03), leading: 1.08 }),
  },
};
