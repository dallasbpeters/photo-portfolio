import { describe, expect, it } from "vitest";
import {
  COVER_SIZES,
  COVER_STYLE,
  changePrompt,
  colorInWords,
  coverColorsFrom,
  coverPrompt,
  coverSize,
  isPictureColor,
  referenceWords,
} from "../../config/coverScene";

const PALETTE = [
  { name: "Blue", value: "#0b41e0" },
  { name: "Mint", value: "#00ab8c" },
  { name: "Error", value: "#a7002a" },
  { name: "Yellow", value: "#e3c51f" },
  { name: "Muted ink", value: "#2c312b" },
  { name: "Paper", value: "#f7f7f2" },
];
const VALUES = PALETTE.map((p) => p.value);

describe("coverColorsFrom", () => {
  it("deals a palette into a dark ground, two cool colors and a yellow", () => {
    expect(coverColorsFrom(VALUES)).toEqual({
      accent: "#e3c51f",
      ground: "#2c312b",
      main: "#0b41e0",
      second: "#00ab8c",
    });
  });

  it("has four different colors for a brand with none", () => {
    expect(new Set(Object.values(coverColorsFrom([]))).size).toBe(4);
  });

  it("skips what is not a plain hex color", () => {
    expect(coverColorsFrom(["rgb(0 0 0)", "#fff"])).toEqual(
      coverColorsFrom([])
    );
  });
});

describe("the prompt", () => {
  const colors = coverColorsFrom(VALUES);
  const prompt = coverPrompt({
    colors,
    palette: PALETTE,
    scene: "A hand holds a row of glass slides.",
    size: coverSize("cover"),
  });

  it("holds the scene and the style, and asks for no lettering", () => {
    expect(prompt).toContain("A hand holds a row of glass slides.");
    expect(prompt).toContain(COVER_STYLE);
    expect(prompt).toContain("No words, letters");
  });

  it("gives every color of the brand by name and value, never to be written", () => {
    for (const { name, value } of PALETTE.filter((p) => p.name !== "Error")) {
      expect(prompt).toContain(value);
      expect(prompt.toLowerCase()).toContain(name.toLowerCase());
    }
    expect(prompt).toContain("near-black (muted ink, #2c312b)");
    expect(prompt).toContain("never write them in the picture");
  });

  it("keeps a brand's colors for errors out of pictures", () => {
    expect(PALETTE.filter((p) => !isPictureColor(p))).toEqual([
      { name: "Error", value: "#a7002a" },
    ]);
  });

  it("says what each reference is for, in the order they are sent", () => {
    const said = referenceWords([{ use: "style" }, { use: "subject" }]);
    expect(said).toContain("Attached picture 1 shows only how to draw");
    expect(said).toContain("Attached picture 2 shows something to put in");
  });

  it("leaves out a color's name when it says what the color is for", () => {
    expect(colorInWords("#a7002a", PALETTE)).not.toContain("error");
  });

  it("keeps the rest of the picture when one thing changes", () => {
    const change = changePrompt("  a smaller hand ");
    expect(change).toContain("Change this illustration: a smaller hand\n");
    expect(change).toContain("Keep everything else");
  });
});

describe("sizes", () => {
  it("offers only sizes the model draws", () => {
    for (const { h, w } of COVER_SIZES) {
      expect(h % 16).toBe(0);
      expect(w % 16).toBe(0);
      expect(w * h).toBeGreaterThanOrEqual(655_360);
      expect(w * h).toBeLessThanOrEqual(8_294_400);
    }
  });

  it("falls back to the story cover", () => {
    expect(coverSize("nope").id).toBe("cover");
  });
});
