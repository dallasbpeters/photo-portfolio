import { describe, expect, it } from "vitest";
import { rampOf } from "../../../../src/components/brandGuide/GuideColor";
import { splitBrief } from "../../../../src/components/brandGuide/GuideImagery";

describe("splitBrief", () => {
  it("puts only the sentences that say what not to do in the avoid list", () => {
    const { avoid, show } = splitBrief(
      "Show real teams at work. Capture the moment of action, not abstract concepts. Avoid stock heroics. Never show glowing brains."
    );
    expect(avoid).toEqual([
      "Avoid stock heroics.",
      "Never show glowing brains.",
    ]);
    expect(show).toBe(
      "Show real teams at work. Capture the moment of action, not abstract concepts."
    );
  });
});

describe("rampOf", () => {
  it("makes nine steps and keeps the kit's own value exact", () => {
    const steps = rampOf("#2853dd");
    expect(steps.map((s) => s.step)).toEqual([
      100, 200, 300, 400, 500, 600, 700, 800, 900,
    ]);
    expect(steps.filter((s) => s.own).map((s) => s.hex)).toEqual(["#2853DD"]);
  });
});
