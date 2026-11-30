import { expect, it } from "vitest";
import {
  EMPTY_GUIDELINES,
  hasGuidelines,
  sanitizeGuidelines,
} from "../../config/brandGuidelines";

it("keeps well-formed fields and drops the rest", () => {
  const g = sanitizeGuidelines({
    extra: "ignored",
    headlines: ["one", "", 3],
    personality: [
      { at: 5, from: "A", to: "B" },
      { at: 0.5, from: "", to: "B" },
    ],
    positioning: "  A claim  ",
    values: [{ name: "Craft", why: "x" }, { why: "no name" }, "junk"],
    voice: [
      { offBrand: "b", onBrand: "a", principle: "P" },
      { onBrand: "no principle" },
    ],
  });
  expect(g.positioning).toBe("A claim");
  expect(g.values).toHaveLength(1);
  expect(g.values[0]?.name).toBe("Craft");
  // `at` out of range is clamped to [0, 1].
  expect(g.personality).toHaveLength(1);
  expect(g.personality[0]?.at).toBe(1);
  expect(g.voice).toHaveLength(1);
  expect(g.headlines).toEqual(["one"]);
});

it("reports whether a kit actually states guidelines", () => {
  expect(hasGuidelines(EMPTY_GUIDELINES)).toBe(false);
  expect(hasGuidelines(sanitizeGuidelines({ story: "A story." }))).toBe(true);
});
