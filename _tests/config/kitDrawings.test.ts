import { describe, expect, it } from "vitest";
import { sanitizeKitDoc } from "../../config/brandKit";
import { cleanKitDrawing, MAX_KIT_DRAWINGS } from "../../config/kitDrawings";

const saved = {
  drawing: "flow",
  id: "a1",
  name: " Flow Lines band ",
  size: { h: 400, w: 1200 },
  values: { cols: 4, drawing: "flow", lineColor: "#121210", vary: true },
};

describe("kit drawings", () => {
  it("keeps a named recipe, its name trimmed", () => {
    expect(cleanKitDrawing(saved)).toEqual({
      ...saved,
      name: "Flow Lines band",
    });
  });

  it("drops one with no name, a bad size or settings that are not plain values", () => {
    expect(cleanKitDrawing({ ...saved, name: "" })).toBeNull();
    expect(cleanKitDrawing({ ...saved, size: { h: 0, w: 10 } })).toBeNull();
    expect(
      cleanKitDrawing({ ...saved, values: { nested: { a: 1 } } })?.values
    ).toEqual({});
  });

  it("is kept on the kit, and a kit without any reads as none", () => {
    expect(sanitizeKitDoc({ drawings: [saved] }).drawings).toHaveLength(1);
    expect(sanitizeKitDoc({}).drawings).toEqual([]);
    const many = Array.from({ length: MAX_KIT_DRAWINGS + 5 }, (_, i) => ({
      ...saved,
      id: `d${i}`,
    }));
    expect(sanitizeKitDoc({ drawings: many }).drawings).toHaveLength(
      MAX_KIT_DRAWINGS
    );
  });
});
