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

it("keeps each time of day's own colors, and falls back to its preset", async () => {
  const { skyLookOf, SKY_LOOKS } = await import("../../config/pageSky.js");
  const sky = cleanSky({
    looks: {
      day: {
        stops: ["#112233", "#445566", "#778899"],
        tint: "rgba(255,0,0,0.2)",
      },
      dusk: { stops: ["#000", "red;}", "#fff"] },
      night: "junk",
    },
  });
  expect(sky.looks.day).toEqual({
    stops: ["#112233", "#445566", "#778899"],
    tint: "rgba(255,0,0,0.2)",
  });
  expect(sky.looks.dusk).toBeUndefined();
  expect(skyLookOf(sky, "night").stops).toEqual(SKY_LOOKS.night.stops);
});

it("keeps a brand swatch's color for the sky, as its own hex", () => {
  const sky = cleanSky({
    looks: {
      dusk: {
        stops: ["var(--kit-ink, #101a3a)", "#7a3e78", "oklch(0.7 0.1 40)"],
        tint: "var(--kit-glow, #ff8a6c)",
      },
    },
  });
  expect(sky.looks.dusk).toEqual({
    stops: ["#101a3a", "#7a3e78", "oklch(0.7 0.1 40)"],
    tint: "#ff8a6c",
  });
});
