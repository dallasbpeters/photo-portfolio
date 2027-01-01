import { expect, it } from "vitest";
import { coverCost, coverModel } from "../../config/coverModels";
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

it("falls back to the model the style was made for", () => {
  expect(coverModel("gone").id).toBe("gpt");
});
