import { expect, it } from "vitest";
import { cleanPageSections } from "../../config/pageSections.js";
import { cleanSky, SKY_RANGES } from "../../config/pageSky.js";

it("keeps a Sky's clouds, time and motion within bounds", () => {
  const sky = cleanSky({
    collectionId: "86e01ac0-be73",
    count: 500,
    images: [
      "https://example.com/a.png",
      "http://x.com/b.png",
      "junk",
      "https://example.com/a.png",
    ],
    speed: -5,
    switcher: true,
    time: "midnight",
  });
  expect(sky.images).toEqual(["https://example.com/a.png"]);
  expect(sky.count).toBe(SKY_RANGES.count.max);
  expect(sky.speed).toBe(SKY_RANGES.speed.min);
  expect(sky.time).toBe("day");
  expect(sky.switcher).toBe(true);
});

it("keeps one Sky per page", () => {
  const sections = cleanPageSections([
    { id: "a", placement: "sky", sky: {} },
    { id: "b", placement: "sky", sky: {} },
  ]);
  expect(sections.map((s) => s.placement)).toEqual(["sky", "section"]);
});
