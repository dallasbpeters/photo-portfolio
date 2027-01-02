import { expect, it } from "vitest";
import {
  COVER_MODELS,
  changerFor,
  coverCost,
  coverModel,
} from "../../config/coverModels";
import { coverSize } from "../../config/coverScene";

const cover = coverSize("cover");

it("counts every picture, and every reference sent along", () => {
  const gpt = coverModel("gpt");
  expect(coverCost(gpt, cover, 1)).toBe("about 6 to 9¢");
  expect(coverCost(gpt, cover, 4)).toBe("about 24 to 36¢");
  expect(coverCost(gpt, cover, 1, 2)).toBe("about 6 to 15¢");
});

it("prices Recraft by whether it draws from references", () => {
  const recraft = coverModel("recraft");
  expect(coverCost(recraft, cover, 2)).toBe("about 16¢");
  expect(coverCost(recraft, cover, 2, 3)).toBe("about 11¢");
});

it("adds the tracing to an SVG drawn from references", () => {
  const svg = coverModel("gpt-svg");
  expect(coverCost(svg, cover, 1)).toBe("about 6 to 9¢");
  expect(coverCost(svg, cover, 2, 2)).toBe("about 14 to 32¢");
});

it("names another model to try for each", () => {
  for (const { id, instead } of COVER_MODELS) {
    expect(coverModel(instead).id).toBe(instead);
    expect(instead).not.toBe(id);
  }
});

it("has a model that can change what each one draws, in the same format", () => {
  for (const model of COVER_MODELS) {
    const changer = changerFor(model);
    expect(changer.references).toBe("any");
    expect(changer.format).toBe(model.format);
    expect(changer === model).toBe(model.references === "any");
  }
});

it("falls back to the model the style was made for", () => {
  expect(coverModel("gone").id).toBe("gpt");
});
