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
  MAX_COVER_STYLE,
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

const THINGS = /\b(page|paper|laptop|screen|bars?|table)\b/i;
const NOBODY = /no people|no hands/i;

describe("the prompt", () => {
  const colors = coverColorsFrom(VALUES);
  const prompt = coverPrompt({
    colors,
    palette: PALETTE,
    scene: "A door stands open at the end of a path.",
    size: coverSize("cover"),
  });

  it("holds the scene and the style, and asks for no lettering", () => {
    expect(prompt).toContain("A door stands open at the end of a path.");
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

  it("says where the ground goes, and that it isn't white", () => {
    const [first] = prompt.split(". ");
    expect(first).toContain(
      "on a solid near-black (muted ink, #2c312b) ground"
    );
    expect(prompt).toContain("out to all four edges");
    expect(prompt).toContain("No part of the ground is white");
  });

  it("lets a white ground be white", () => {
    const onPaper = coverPrompt({
      colors: { ...colors, ground: "#f7f7f2" },
      palette: PALETTE,
      scene: "A door.",
      size: coverSize("cover"),
    });
    expect(onPaper).toContain("#f7f7f2");
    expect(onPaper).not.toContain("is white");
  });

  it("is flat, holds only what the scene names, and no lab equipment", () => {
    expect(COVER_STYLE.length).toBeLessThanOrEqual(MAX_COVER_STYLE);
    expect(prompt).toContain("no shading, gradient, grain");
    expect(prompt).toContain("add nothing to it");
    expect(prompt).toContain("Never any laboratory equipment");
  });

  it("says the same of the objects in a style of one's own", () => {
    const own = coverPrompt({
      colors,
      palette: PALETTE,
      scene: "A door.",
      size: coverSize("cover"),
      style: "Fine even hatching.",
    });
    expect(own).toContain("ground. Fine even hatching.");
    expect(own).not.toContain("Flat geometric");
    expect(own).toContain("add nothing to it");
    expect(own).toContain("Never any laboratory equipment");
    expect(own).toContain("No words, letters, numbers, logos or brackets");
  });

  it("keeps the subject inside the cut in a style of one's own", () => {
    const banner = coverPrompt({
      colors,
      drawn: { h: 1024, w: 3072 },
      palette: PALETTE,
      scene: "A door.",
      size: coverSize("li-company-cover"),
      style: "Fine even hatching.",
    });
    expect(banner).toContain("ground. Fine even hatching.");
    expect(banner).toContain("add nothing to it");
    expect(banner).toContain("will be cut off: only the middle");
  });

  it("never brings up paper, screens or charts but to keep them out", () => {
    const asked = (scene: string) =>
      coverPrompt({
        colors,
        palette: PALETTE,
        scene,
        size: coverSize("cover"),
      });
    const [before = "", after = ""] = asked("Portrait of a scientist.").split(
      "so there are none:"
    );
    expect(THINGS.test(before)).toBe(false);
    expect(after).toContain("paper, notebooks or documents");
    expect(after).toContain("laptops, tablets, phones or screens");
    // What was asked for is never told to stay out.
    const typing = asked("A doctor typing on his laptop.");
    expect(typing).not.toContain("laptops, tablets, phones or screens");
    expect(typing).toContain("paper, notebooks or documents");
    const all = asked("A chart on a page, a phone and an envelope.");
    expect(all).not.toContain("so there are none");
  });

  it("never forbids people", () => {
    expect(NOBODY.test(prompt)).toBe(false);
  });

  it("takes a photo when a photo is asked for", () => {
    const of = (scene: string, style?: string) =>
      coverPrompt({
        colors,
        palette: PALETTE,
        scene,
        size: coverSize("cover"),
        style,
      });
    const photo = of("A photo of a scientist");
    expect(photo).toContain("Editorial cover photograph");
    expect(photo).not.toContain(COVER_STYLE);
    expect(photo).toContain("Skin, hair and natural materials keep their real");
    expect(of("A photo album on a chair")).toContain(COVER_STYLE);
    // A style picked by hand, or a theme's, still decides.
    const drawn = of("A photo of a scientist", "Fine even hatching.");
    expect(drawn).toContain("Editorial cover illustration");
    expect(drawn).toContain("It is still drawn exactly as said above");
  });

  it("holds a picture to as few colors as it is given", () => {
    const one = coverPrompt({
      colors: { ...colors, accent: colors.main, second: colors.main },
      scene: "A bridge.",
      size: "portrait",
      style: "",
    });
    expect(one).toContain("in one color only");
    expect(one).not.toContain("The accent is");
    const two = coverPrompt({
      colors: { ...colors, accent: colors.second },
      scene: "A bridge.",
      size: "portrait",
      style: "",
    });
    expect(two).toContain("in two colors only");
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
    const change = changePrompt("  a smaller door ");
    expect(change).toContain("Change this illustration: a smaller door\n");
    expect(change).toContain("Keep everything else");
    expect(change).not.toContain("Attached picture");
  });

  it("counts a change's references on from the cover itself", () => {
    const change = changePrompt("hold this cube", [{ use: "subject" }]);
    expect(change).toContain("picture 1 is the illustration to change");
    expect(change).toContain("picture 2 is a reference for the change");
    expect(change).toContain("the way it is drawn");
  });

  it("lets go of how a cover is drawn when it is to be drawn like another", () => {
    const change = changePrompt("bolder lines", [{ use: "style" }]);
    expect(change).toContain("picture 2 shows only how to draw");
    expect(change).toContain("what it shows, the composition and the colors");
    expect(change).not.toContain("the way it is drawn");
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
