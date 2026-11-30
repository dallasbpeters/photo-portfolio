import { expect, it } from "vitest";
import { layoutCollage } from "../../../../src/components/brandGuide/guideCollage";

const H = 600;

it("spreads pieces in two staggered bands, none overlapping", () => {
  const { pieces, width } = layoutCollage([16 / 9, 4 / 5, 1, 3 / 2, 2, 0.6], H);
  // Both bands are used.
  expect(new Set(pieces.map((p) => p.y + p.h / 2 < H / 2))).toEqual(
    new Set([true, false])
  );
  for (const [i, a] of pieces.entries()) {
    expect(a.y + a.h).toBeLessThanOrEqual(H);
    for (const b of pieces.slice(i + 1)) {
      const apart =
        a.x + a.w <= b.x ||
        b.x + b.w <= a.x ||
        a.y + a.h <= b.y ||
        b.y + b.h <= a.y;
      expect(apart).toBe(true);
    }
  }
  expect(width).toBe(Math.max(...pieces.map((p) => p.x + p.w)));
});

it("keeps each piece's shape, narrowing a tall one to fit its band", () => {
  const { pieces } = layoutCollage([0.3], H);
  const [tall] = pieces;
  expect(tall?.h).toBeLessThanOrEqual(H * 0.48);
  expect((tall?.w ?? 0) / (tall?.h ?? 1)).toBeCloseTo(0.3, 1);
});

it("lays out the same every time, each piece at a depth", () => {
  const a = layoutCollage([1, 2, 0.8], H);
  expect(layoutCollage([1, 2, 0.8], H)).toEqual(a);
  for (const p of a.pieces) {
    expect(p.z).toBeGreaterThan(0);
    expect(p.z).toBeLessThanOrEqual(0.08);
  }
});
