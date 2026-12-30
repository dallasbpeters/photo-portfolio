import { expect, it } from "vitest";
import { counted } from "../../../../boards/brand/kitSync/exportDeliverables";

it("says a repeated failure once, with how many times", () => {
  expect(
    counted([
      "Flyer cover (no matching canvas item)",
      "Flyer cover (no matching canvas item)",
      "Business card (Could not print the PDF.)",
      "Flyer cover (no matching canvas item)",
    ])
  ).toEqual([
    "Flyer cover (no matching canvas item) ×3",
    "Business card (Could not print the PDF.)",
  ]);
});
