import { describe, expect, it } from "vitest";
import { coverCall, fitSvg } from "../../../api/_lib/coverDraw";
import { coverModel } from "../../../config/coverModels";
import { coverSize } from "../../../config/coverScene";

const PICTURE = "https://store.example.com/a.png";

const callOf = (model: string, pictures: string[] = [], size = "cover") =>
  coverCall({
    colors: {
      accent: "#e3c51f",
      ground: "#2c312b",
      main: "#0b41e0",
      second: "#00ab8c",
    },
    model: coverModel(model),
    palette: ["#0b41e0", "#f7f7f2"],
    pictures,
    prompt: "A door.",
    size: coverSize(size),
  });

describe("coverCall", () => {
  it("asks GPT Image for the file wanted, and edits when sent pictures", () => {
    expect(callOf("gpt").body.output_format).toBe("png");
    expect(callOf("gpt-svg").body.output_format).toBe("svg");
    expect(callOf("gpt-svg", [PICTURE]).endpoint).toBe(
      "openai/gpt-image-2.6/sunburst/edit"
    );
  });

  it("asks Nano Banana for a shape by name", () => {
    expect(callOf("nano", [], "portrait")).toMatchObject({
      body: { aspect_ratio: "4:5", resolution: "2K" },
      endpoint: "google/nano-banana-3",
    });
    expect(callOf("nano", [PICTURE]).endpoint).toBe(
      "google/nano-banana-3/edit"
    );
  });

  it("sends Recraft each color once, and its references to the styled one", () => {
    const { body, endpoint } = callOf("recraft", [PICTURE]);
    expect(endpoint).toBe("recraft/v4/style/text-to-vector");
    expect(body.image_urls).toEqual([PICTURE]);
    expect(body.colors).toHaveLength(4);
    expect(callOf("recraft-pro").endpoint).toContain("/pro/");
  });
});

describe("fitSvg", () => {
  const size = coverSize("link");

  it("fills the size asked for, keeping the drawing's own box", () => {
    const out = fitSvg(
      '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 160 90"><path stroke-width="2"/></svg>',
      size
    );
    expect(out).toContain(
      '<svg width="1920" height="1008" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" xmlns='
    );
    expect(out).toContain('<path stroke-width="2"/>');
  });

  it("makes a box from the sides when there is none", () => {
    expect(fitSvg('<svg width="160" height="90px"></svg>', size)).toContain(
      'viewBox="0 0 160 90"'
    );
  });
});
