import { expect, it } from "vitest";
import {
  brandColorsIn,
  COVER_DEFAULTS,
  colorsIn,
} from "../../../../boards/studio/covers/coverSettings";

const PALETTE = [
  { name: "Blue", value: "#0b41e0" },
  { name: "Mint", value: "#00ab8c" },
  { name: "Yellow", value: "#e3c51f" },
  { name: "Night", value: "#2c312b" },
  { name: "Sky", value: "#3aa0ff" },
  { name: "Error", value: "#a7002a" },
];

it("deals the four parts from the brand, but not from its status colors", () => {
  expect(brandColorsIn(COVER_DEFAULTS, PALETTE)).not.toContain("#a7002a");
});

it("gives settings saved with a color switched off the colors they had", () => {
  const saved = { ...COVER_DEFAULTS, flipped: "#00ab8c" };
  const colors = colorsIn(saved, brandColorsIn(saved, PALETTE));
  expect(Object.values(colors)).not.toContain("#00ab8c");
  expect(colors.main).toBe("#0b41e0");
});
