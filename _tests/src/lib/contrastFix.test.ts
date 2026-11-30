import { describe, expect, it } from "vitest";
import type { PaletteEntry } from "../../../config/brandKit.js";
import { contrastRatio } from "../../../config/theme.js";
import {
  fixContrast,
  passingPaint,
  repaint,
} from "../../../src/lib/contrastFix";
import { hexToOklch } from "../../../src/lib/oklch";

const palette: PaletteEntry[] = [
  { id: "ink", name: "Ink", role: "text", value: "#16181d" },
  { id: "info", name: "Info", role: "accent", value: "#2b90d8" },
  { id: "paper", name: "Paper", role: "background", value: "#faf8f5" },
];

describe("passingPaint", () => {
  it("moves the color in lightness only until it passes", () => {
    const paint = passingPaint("#2b90d8", "#faf8f5", 4.5, []);
    expect(paint?.palette).toBeNull();
    expect(contrastRatio(paint?.hex ?? "", "#faf8f5")).toBeGreaterThanOrEqual(
      4.5
    );
    const before = hexToOklch("#2b90d8");
    const after = hexToOklch(paint?.hex ?? "");
    expect(after?.l).toBeLessThan(before?.l ?? 0);
    expect(Math.abs((after?.h ?? 0) - (before?.h ?? 0))).toBeLessThan(3);
  });

  it("uses a palette color that passes and is about as close", () => {
    const near: PaletteEntry[] = [
      ...palette,
      { id: "deep-info", name: "Deep info", role: "accent", value: "#1f6fae" },
    ];
    const paint = passingPaint("#2b90d8", "#faf8f5", 4.5, near);
    expect(paint?.palette?.name).toBe("Deep info");
    expect(paint?.value).toBe("var(--kit-deep-info, #1f6fae)");
  });

  it("does not jump to a far palette color", () => {
    // Ink passes, but blue text turning black is not the smallest change.
    expect(
      passingPaint("#2b90d8", "#faf8f5", 4.5, palette)?.palette
    ).toBeNull();
  });
});

describe("repaint", () => {
  it("changes text paints that draw the color, palette tokens included", () => {
    const look = {
      background: "var(--kit-info, #2b90d8)",
      color: "var(--kit-paper, #faf8f5)",
      hover: { color: "#FAF8F5" },
    };
    const { count, look: next } = repaint(
      look,
      "text",
      "#faf8f5",
      "#ffffff",
      palette
    );
    expect(count).toBe(2);
    expect(next).toEqual({
      background: "var(--kit-info, #2b90d8)",
      color: "#ffffff",
      hover: { color: "#ffffff" },
    });
  });

  it("leaves the look alone when nothing draws the color", () => {
    const look = { color: "#000000" };
    expect(repaint(look, "text", "#faf8f5", "#fff", palette).look).toBe(look);
  });
});

describe("fixContrast", () => {
  const failure = {
    background: "#2b90d8",
    expected: "4.5:1",
    foreground: "#faf8f5",
    ratio: 3.25,
  };

  it("moves the ground when the text color is not the look's own", () => {
    const fix = fixContrast(
      { background: "var(--kit-info, #2b90d8)" },
      failure,
      palette
    );
    expect(fix?.part).toBe("ground");
    expect(contrastRatio(fix?.to.hex ?? "", "#faf8f5")).toBeGreaterThanOrEqual(
      4.5
    );
  });

  it("returns null when the look sets neither color", () => {
    expect(fixContrast({ radius: 4 }, failure, palette)).toBeNull();
  });
});
