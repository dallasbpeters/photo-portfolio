import type { Font } from "opentype.js";
import { describe, expect, it } from "vitest";
import { withTrack } from "../../../../../src/boards/studio/layouts/fontControls";
import { setText } from "../../../../../src/boards/studio/layouts/layoutKit";
import { faceOf } from "../../../../../src/boards/studio/layouts/tape";

/** A face where each letter is half an em wide, plus its letter spacing. */
const face = {
  ascender: 800,
  descender: -200,
  getAdvanceWidth: (
    text: string,
    size: number,
    options?: { letterSpacing?: number }
  ) => text.length * size * (0.5 + (options?.letterSpacing ?? 0)),
  getPath: () => ({ toPathData: () => "M0 0" }),
  unitsPerEm: 1000,
} as unknown as Font;

const style = { fill: "#000", keep: true, size: 10, w: 100, x: 0, y: 0 };

describe("letter spacing on the Studio's templates", () => {
  it("keeps the layout's own spacing when the setting is 0", () => {
    expect(withTrack(face, 0)).toBe(face);
  });

  it("adds the setting to every line set in that face", () => {
    // Twenty letters: 100 wide plain, so one line; 140 with 0.2em more.
    const plain = setText(face, "abcdefghij klmnopqrs", style);
    const spaced = setText(withTrack(face, 0.2), "abcdefghij klmnopqrs", style);
    expect(spaced.h).toBeGreaterThan(plain.h);
  });

  it("keeps the face it stands for, so a frame made from it keeps its font", () => {
    faceOf.set(face, { family: "g:Bebas Neue", weight: 700 });
    expect(faceOf.get(withTrack(face, -0.04) as Font)).toEqual({
      family: "g:Bebas Neue",
      weight: 700,
    });
  });
});
