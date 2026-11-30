import { expect, it } from "vitest";
import {
  pickLocalFace,
  weightOfStyle,
} from "../../../../../src/boards/studio/generators/localFonts";

const fonts = [
  { family: "Proxima Nova", style: "Regular" },
  { family: "Proxima Nova", style: "Bold" },
  { family: "Proxima Nova", style: "Bold Italic" },
  { family: "Proxima Nova", style: "Semibold" },
  { family: "Neue Haas Grotesk Display Pro", style: "55 Roman" },
  { family: "Neue Haas Grotesk Display Pro Light", style: "Regular" },
];

it("reads a face's weight from its style name", () => {
  expect(weightOfStyle("Regular")).toBe(400);
  expect(weightOfStyle("Semibold")).toBe(600);
  expect(weightOfStyle("Extra Bold Italic")).toBe(800);
  expect(weightOfStyle("Black")).toBe(900);
});

it("finds an Adobe CSS name among the installed families, at the weight", () => {
  expect(pickLocalFace(fonts, "proxima-nova", 700, false)?.style).toBe("Bold");
  expect(pickLocalFace(fonts, "proxima-nova", 620, false)?.style).toBe(
    "Semibold"
  );
  expect(pickLocalFace(fonts, "proxima-nova", 700, true)?.style).toBe(
    "Bold Italic"
  );
});

it("matches a family with a word the CSS name leaves off, the closest one", () => {
  expect(
    pickLocalFace(fonts, "neue-haas-grotesk-display", 400, false)?.family
  ).toBe("Neue Haas Grotesk Display Pro");
});

it("finds nothing for a family that isn't installed", () => {
  expect(pickLocalFace(fonts, "brandon-grotesque", 400, false)).toBeNull();
});
