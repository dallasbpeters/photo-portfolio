import type { Box } from "../../../creative/creativeModel";
import type { CoverTheme, ThemeLayout } from "./coverTheme";
import { titleAndBody } from "./sets/shared";
import type { Look, ThemeSheet } from "./themeSheet";

/**
 * A cover's words and its picture side by side in a banner, and one over the
 * other in a story. A theme's own layouts are made for a page: in a banner
 * their words come out too small to read, and a story's foot, which is under
 * the app's own buttons, would be left empty.
 */
export interface Spread {
  /** The theme's picture, or the drawing it has where there is none. */
  art: (s: ThemeSheet, box: Box) => void;
  /** Whether the art runs off the cover, or stands clear of its edges. */
  edge: boolean;
  /** How the headline is set. */
  head: (s: ThemeSheet) => Look & { face: NonNullable<Look["face"]> };
}

/** The art's share of a banner, and the most it is for how tall that is. */
const ART = 0.44;
const ART_TALL = 1.9;

const banner = (s: ThemeSheet, own: Spread, flip: boolean): void => {
  const wide = Math.min(s.w * ART, s.h * ART_TALL);
  const gap = own.edge ? 0 : s.m;
  own.art(s, {
    height: s.h - gap * 2,
    width: wide - gap,
    x: flip ? gap : s.w - wide,
    y: gap,
  });
  const x = flip ? wide + s.m * 1.5 : s.m;
  const width = s.w - wide - s.m * 2.5;
  // A printed card is taller for its length, and its logo smaller for it.
  const logo = s.w > s.h * 2.2 ? 0.42 : 0.3;
  const foot = s.h - s.m * 1.2;
  const room = foot - s.u * logo * 0.3 - s.m * 1.9;
  titleAndBody(
    s,
    { height: room, width, x, y: s.m * 0.8 },
    { ...own.head(s), most: 0.25 }
  );
  s.logo({ foot, x }, { width: logo });
  s.label(
    {
      width: width - s.u * logo - s.m,
      x: x + s.u * logo + s.m,
      y: foot - s.smallSize * 1.25,
    },
    { align: "right" }
  );
};

const story = (s: ThemeSheet, own: Spread): void => {
  const width = s.w - s.m * 2;
  const top = s.m * 0.8 + s.u * 0.055;
  s.logo({ foot: top, x: s.m }, { width: 0.2 });
  s.label(
    { width: width * 0.6, x: s.m + width * 0.4, y: top - s.smallSize * 1.25 },
    { align: "right" }
  );
  const under = titleAndBody(
    s,
    { height: s.h * 0.44, width, x: s.m, y: top + s.m },
    { ...own.head(s), most: 0.13 },
    { size: s.u * 0.04 }
  );
  const y = under + s.m * 0.9;
  own.art(
    s,
    own.edge
      ? { height: s.h - y, width: s.w, x: 0, y }
      : { height: s.floor - s.m - y, width, x: s.m, y }
  );
};

/** Lays a cover out for its shape, where the theme's own layout can't be. */
export const spreadOut = (
  s: ThemeSheet,
  theme: CoverTheme,
  layout: ThemeLayout
): boolean => {
  if (!(s.band || s.story)) {
    return false;
  }
  s.fill(s.all, s.tone.ground);
  if (s.band) {
    banner(s, theme.spread, theme.layouts.indexOf(layout) % 2 === 1);
  } else {
    story(s, theme.spread);
  }
  return true;
};
