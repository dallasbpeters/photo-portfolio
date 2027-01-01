import type { Box } from "../../../../creative/creativeModel";
import { PLAIN } from "../linework";
import type { ThemeSheet } from "../themeSheet";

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
