import type { Box } from "../../../../creative/creativeModel";
import type { ThemeFace } from "../fitWords";
import { PLAIN } from "../linework";
import type { Look, ThemeSheet } from "../themeSheet";

/** A box set in by the same amount all round. */
export const inset = (box: Box, by: number): Box => ({
  height: box.height - by * 2,
  width: box.width - by * 2,
  x: box.x + by,
  y: box.y + by,
});

/** 0, 1, 2 and so on, `count` of them. */
export const range = (count: number): number[] =>
  Array.from({ length: count }, (_, i) => i);

/** With no words: one plain drawing, well inside the edges. */
export const noLayout = (s: ThemeSheet): void => {
  s.fill(s.all, s.tone.ground);
  s.draw(inset(s.all, s.m * 2), PLAIN);
};

/** How much of a box its running text may take, under a title. */
const SHARE = 0.45;

const SMALLER = 0.95;
/** As small as running text is ever set, of the cover's short side. */
const TINY = 0.02;

/** Running text at its own size, or as much smaller as its box needs. */
export const bodyIn = (
  s: ThemeSheet,
  box: Box,
  look: Look & { size: number }
): number => {
  let { size } = look;
  while (
    size > s.u * TINY &&
    s.bodyHeight(box.width, { ...look, size }) > box.height
  ) {
    size *= SMALLER;
  }
  return s.body(box, { ...look, size });
};

/**
 * A title with its running text under it, sharing one box. With nothing
 * written for the text, the title has the whole box. A `foot` sets both from
 * the bottom up, and a `middle` sets them around it.
 * Returns where they end.
 */
export const titleAndBody = (
  s: ThemeSheet,
  box: Box,
  look: Look & { face: ThemeFace },
  { foot, middle, ...text }: Look & { foot?: number; middle?: number } = {}
): number => {
  const { body, headline } = s.ask.words;
  const most = box.height * (headline.trim() ? SHARE : 1);
  let size = Math.max(text.size ?? s.u * 0.03, s.smallSize);
  while (
    size > s.smallSize &&
    s.bodyHeight(box.width, { ...text, size }) > most
  ) {
    size *= SMALLER;
  }
  const gap = body.trim() && headline.trim() ? size * 1.1 : 0;
  const tall = s.bodyHeight(box.width, { ...text, size });
  const room = { height: box.height - tall - gap, width: box.width };
  const all = tall + gap + s.titleHeight(room, look);
  const top = middle === undefined ? box.y : middle - all / 2;
  const y = foot === undefined ? top : foot - all;
  const under = s.title({ ...box, ...room, y }, look);
  return s.body(
    { width: box.width, x: box.x, y: under + gap },
    {
      ...text,
      color: text.color ?? look.color,
      size,
    }
  );
};
