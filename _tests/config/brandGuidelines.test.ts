import { expect, it } from "vitest";
import {
  EMPTY_GUIDELINES,
  hasGuidelines,
  rationaleCovers,
  rationaleFor,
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

it("keeps the artwork rules, trimmed", () => {
  const g = sanitizeGuidelines({
    artwork: "  Square cells only.\n\nOne edge.  ",
  });
  expect(g.artwork).toBe("Square cells only.\n\nOne edge.");
  expect(sanitizeGuidelines({ artwork: 3 }).artwork).toBe("");
});

it("reports whether a kit actually states guidelines", () => {
  expect(hasGuidelines(EMPTY_GUIDELINES)).toBe(false);
  expect(hasGuidelines(sanitizeGuidelines({ story: "A story." }))).toBe(true);
});

it("keeps the reasons for the type, dropping faces with no name or reason", () => {
  const g = sanitizeGuidelines({
    typography: {
      approach: " Quiet and exact. ",
      faces: [
        { name: "Inter", use: "Body and UI.", why: "Open apertures." },
        { name: "", why: "no name" },
        { name: "Fraunces" },
      ],
      pairing: "A serif voice over a neutral sans.",
    },
  });
  expect(g.typography.approach).toBe("Quiet and exact.");
  expect(g.typography.faces.map((f) => f.name)).toEqual(["Inter"]);
  expect(sanitizeGuidelines({}).typography.faces).toEqual([]);
});

it("matches a face's reason by name, and knows when the faces changed", () => {
  const { typography } = sanitizeGuidelines({
    typography: { faces: [{ name: "Inter", why: "Neutral." }] },
  });
  expect(rationaleFor(typography, " inter ")?.why).toBe("Neutral.");
  expect(rationaleFor(typography, "Fraunces")).toBeNull();
  expect(rationaleCovers(typography, ["Inter"])).toBe(true);
  expect(rationaleCovers(typography, ["Inter", "Fraunces"])).toBe(false);
  expect(rationaleCovers(typography, [])).toBe(false);
});
