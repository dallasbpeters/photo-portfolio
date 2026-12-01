import { describe, expect, it } from "vitest";
import { iconStrokeWidth, isSolidIcon } from "../../config/conceptIcon";

const solid = [
  [
    "path",
    {
      clipRule: "evenodd",
      d: "M1 1h2",
      fill: "currentColor",
      fillRule: "evenodd",
      key: "0",
    },
  ],
];
const outline = [
  [
    "path",
    { d: "M1 1h2", key: "0", stroke: "currentColor", strokeWidth: "1.5" },
  ],
  ["circle", { cx: 1, cy: 1, fill: "currentColor", key: "1", r: 1 }],
];

describe("solid icons", () => {
  it("draws a filled icon with no stroke, so its cut-out stays open", () => {
    expect(isSolidIcon(solid)).toBe(true);
    expect(iconStrokeWidth(solid)).toBeUndefined();
  });

  it("keeps the 2px stroke on outline icons, dots and all", () => {
    expect(isSolidIcon(outline)).toBe(false);
    expect(iconStrokeWidth(outline)).toBe(2);
  });

  it("treats a missing drawing as an outline icon", () => {
    expect(iconStrokeWidth(undefined)).toBe(2);
    expect(iconStrokeWidth([])).toBe(2);
  });
});
