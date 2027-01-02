import type { CoverTheme, ThemeLayout } from "../coverTheme";
import { WOVEN } from "../weaveMarks";
import { titleAndBody } from "./shared";

// A band where the lines thicken into a sign.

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
    titleAndBody(
      s,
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
    s.body({
      width: width * (s.wide ? 0.6 : 0.86),
      x: s.m,
      y: foot + s.m * 0.8,
    });
    s.logo({ foot: s.h - s.m, x: s.w - s.m }, { align: "right", width: 0.17 });
  },
  id: "words",
  label: "Words alone",
  picture: "none",
};

export const wovenTheme: CoverTheme = {
  about: "Even lines that thicken into a sign: a page, a tick, a table",
  bare: (s) => {
    s.fill(s.all, s.tone.ground);
    s.draw(s.all, WOVEN);
  },
  id: "woven",
  layouts: [woven("foot"), woven("top"), wovenSide, wovenPlain],
  name: "Woven",
  spread: {
    art: (s, box) => s.draw(box, WOVEN),
    edge: true,
    head: (s) => ({ face: s.face("headline", 400, -0.025), leading: 1.06 }),
  },
};
