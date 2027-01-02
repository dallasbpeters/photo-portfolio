import type { CoverTheme, ThemeLayout } from "../coverTheme";
import { PLAIN } from "../linework";
import { THEME_LOOKS } from "../themeLooks";
import { inset, titleAndBody } from "./shared";

// A very simple drawing, its title over the foot of it.

const simple = (further: number, id: string, label: string): ThemeLayout => ({
  build: (s) => {
    const tone = s.at(further);
    s.fill(s.all, tone.ground);
    const face = s.face("headline", 600, -0.03);
    const width = s.w - s.m * 2;
    const tall = s.h * (s.wide ? 0.34 : 0.3);
    const art = s.wide
      ? {
          height: s.h * 0.86,
          width: s.w * 0.52,
          x: s.w * 0.44,
          y: s.h * 0.07,
        }
      : {
          height: s.h - tall - s.m * 2.6,
          width: s.w * 0.84,
          x: s.w * 0.08,
          y: s.m * 2.2,
        };
    s.picture(art, () => s.draw(art, PLAIN, tone, further), { fit: "contain" });
    s.logo(
      { foot: s.m + s.u * 0.045, x: s.w - s.m },
      {
        align: "right",
        ground: tone.ground,
        width: 0.15,
      }
    );
    s.label(
      { width, x: s.m, y: s.m + s.u * 0.045 - s.smallSize * 1.25 },
      { color: tone.words }
    );
    const fit = { face, leading: 0.98, most: s.wide ? 0.13 : 0.125 };
    const box = {
      height: tall - s.m,
      width: s.wide ? s.w * 0.42 : width,
      x: s.m,
      y: 0,
    };
    titleAndBody(
      s,
      box,
      { ...fit, color: tone.words },
      { foot: s.h - s.m * 0.8 }
    );
  },
  id,
  label,
  picture: "flat",
});

export const oneLineTheme: CoverTheme = {
  ...THEME_LOOKS["one-line"],
  about: "One very simple drawing, and a few words at the foot",
  bare: (s, layout) => {
    const tone = s.at(layout.id === "light" ? 1 : 0);
    s.fill(s.all, tone.ground);
    const box = inset(s.all, s.m * 2);
    s.picture(box, () => s.draw(box, PLAIN, tone), { fit: "contain" });
  },
  id: "one-line",
  layouts: [
    simple(1, "light", "On the light ground"),
    simple(0, "color", "On a color"),
  ],
  name: "One line",
  spread: {
    art: (s, box) =>
      s.picture(box, () => s.draw(box, PLAIN), { fit: "contain" }),
    edge: false,
    head: (s) => ({ face: s.face("headline", 600, -0.03), leading: 1 }),
  },
};
