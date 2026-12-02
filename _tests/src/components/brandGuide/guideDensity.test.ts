import { expect, it } from "vitest";
import {
  GUIDE_BAND_WIDTH,
  guideDensity,
} from "../../../../src/components/brandGuide/GuideSocialPosts";
import type { BoardItem } from "../../../../src/types";

const frame = (width: number, height: number, body = "") =>
  ({ body, height, id: "f", kind: "frame", width, x: 0, y: 0 }) as BoardItem;

it("draws a small frame wide enough to fill the guide on a 2x screen", () => {
  // 851 across exports at 1702; the guide shows it up to 1800 CSS px wide.
  const f = frame(851, 400);
  const base = 851 * 2;
  expect(base * guideDensity(f, GUIDE_BAND_WIDTH)).toBeGreaterThanOrEqual(3600);
});

it("keeps a tall page's long side within the cap", () => {
  const f = frame(800, 2400);
  const base = 800 * 2;
  expect(base * 3 * guideDensity(f, GUIDE_BAND_WIDTH)).toBeLessThanOrEqual(
    4800 + 1
  );
});

it("never draws below the frame's own export size", () => {
  expect(guideDensity(frame(4000, 4000))).toBeGreaterThanOrEqual(1);
});

it("keeps a post at twice its size when nothing asks for more", () => {
  expect(guideDensity(frame(1080, 1080, "Instagram · Post · 1080×1080"))).toBe(
    2
  );
});
