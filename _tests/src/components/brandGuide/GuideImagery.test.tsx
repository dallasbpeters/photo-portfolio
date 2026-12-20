import { expect, it } from "vitest";
import {
  artworkParagraphs,
  splitBrief,
} from "../../../../src/components/brandGuide/GuideImagery";

it("splits the artwork rules into paragraphs, dropping empty ones", () => {
  expect(artworkParagraphs("Square cells.\n\n  \n\nOne edge.\n")).toEqual([
    "Square cells.",
    "One edge.",
  ]);
  expect(artworkParagraphs("")).toEqual([]);
});

it("puts the sentences that start with Avoid or Never into the avoid list", () => {
  const brief = splitBrief(
    "Show people reading findings. Avoid stock photos. Never invent results."
  );
  expect(brief.show).toBe("Show people reading findings.");
  expect(brief.avoid).toEqual(["Avoid stock photos.", "Never invent results."]);
});
