import { describe, expect, it } from "vitest";
import { coverCall, fitSvg, spreadOfColors } from "../../../api/_lib/coverDraw";
import { COVER_MODELS, coverModel } from "../../../config/coverModels";
import { coverSize } from "../../../config/coverScene";

const PICTURE = "https://store.example.com/a.png";

/** A real brand's colors, all 18 that pictures may use: more than Recraft takes. */
const WHOLE_BRAND = [
  "#0b41e0",
  "#0d23bd",
  "#006733",
  "#00ab8c",
  "#8489ff",
  "#e3c51f",
  "#d3f39c",
  "#080807",
  "#2c312b",
  "#636861",
  "#cccccc",
  "#f1eee7",
  "#f7f7f2",
  "#ffffff",
  "#0a0e12",
  "#1a170f",
  "#efefe6",
  "#3b3b38",
];

const callOf = (
  model: string,
  pictures: string[] = [],
  size = "cover",
  palette = ["#0b41e0", "#f7f7f2"]
) =>
  coverCall({
    colors: {
      accent: "#e3c51f",
      ground: "#2c312b",
      main: "#0b41e0",
      second: "#00ab8c",
    },
    model: coverModel(model),
    palette,
    pictures,
    prompt: "A door.",
    size: coverSize(size),
  });

describe("coverCall", () => {
  it("asks GPT Image for the file wanted, and edits when sent pictures", () => {
    expect(callOf("gpt").body.output_format).toBe("png");
    expect(callOf("gpt-svg").body.output_format).toBe("svg");
    expect(callOf("gpt-svg", [PICTURE])).toMatchObject({
      body: { output_format: "webp" },
      endpoint: "openai/gpt-image-2.6/sunburst/edit",
      trace: true,
    });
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

  it("keeps every model's lists within what fal takes, for a whole brand", () => {
    for (const { id } of COVER_MODELS) {
      for (const pictures of [[], [PICTURE, PICTURE, PICTURE, PICTURE]]) {
        const { body } = callOf(id, pictures, "cover", WHOLE_BRAND);
        for (const list of Object.values(body).filter(Array.isArray)) {
          expect(list.length, id).toBeLessThanOrEqual(10);
        }
      }
    }
  });
});

describe("spreadOfColors", () => {
  it("keeps the cover's own, then the ones least like each other", () => {
    const first = ["#0b41e0", "#00ab8c", "#e3c51f"];
    const sent = spreadOfColors(first, WHOLE_BRAND, 10);
    expect(sent.slice(0, 3)).toEqual(first);
    expect(sent).toHaveLength(10);
    expect(sent).toContain("#8489ff");
    expect(sent).toContain("#d3f39c");
    const whites = ["#f1eee7", "#f7f7f2", "#ffffff", "#efefe6"];
    expect(sent.filter((hex) => whites.includes(hex))).toHaveLength(1);
  });

  it("sends them all when they fit", () => {
    expect(spreadOfColors(["#0B41E0"], ["#0b41e0", "#ffffff"], 10)).toEqual([
      "#0b41e0",
      "#ffffff",
    ]);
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
