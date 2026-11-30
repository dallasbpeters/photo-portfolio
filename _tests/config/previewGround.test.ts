import { describe, expect, it } from "vitest";
import { darkGroundFor } from "../../config/previewGround";

const palette = [
  { value: "#08009d" },
  { value: "#020402" },
  { value: "#faf8f5" },
];

describe("darkGroundFor", () => {
  it("puts a clear component with light text on the kit's darkest color", () => {
    expect(
      darkGroundFor(
        { background: "#ffffff00", color: "var(--kit-xoaop8, #faf8f5)" },
        palette
      )
    ).toBe("#020402");
  });

  it("treats the word transparent as clear", () => {
    expect(
      darkGroundFor({ background: "transparent", color: "#ffffff" }, palette)
    ).toBe("#020402");
  });

  it("leaves a clear component with dark text on the page", () => {
    expect(
      darkGroundFor({ background: "transparent", color: "#020402" }, palette)
    ).toBeUndefined();
  });

  it("leaves a component with its own surface alone", () => {
    expect(
      darkGroundFor({ background: "#08009d", color: "#faf8f5" }, palette)
    ).toBeUndefined();
  });
});
