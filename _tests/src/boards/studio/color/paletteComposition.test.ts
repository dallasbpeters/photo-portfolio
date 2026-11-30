import { describe, expect, it } from "vitest";
import { paletteComposition } from "../../../../../src/boards/studio/color/paletteComposition";

describe("paletteComposition", () => {
  it("places one vector swatch per color, touching, labelled, with no pictures", () => {
    const out = paletteComposition(["#0a1f44", "#f4c430"], ["Primary", ""]);
    const swatches = out.items.filter(
      (i) =>
        i.kind === "drawing" &&
        ["#0a1f44", "#f4c430"].includes((i.config as { fill: string }).fill)
    );
    expect(swatches.map((s) => (s.config as { fill: string }).fill)).toEqual([
      "#0a1f44",
      "#f4c430",
    ]);
    // No gap: the second starts where the first ends, and the first at the edge.
    const [a, b] = swatches;
    expect(a.x).toBe(0);
    expect(b.x).toBe(a.x + a.width);
    expect(out.items.some((i) => i.kind === "reference" || i.imageUrl)).toBe(
      false
    );
    const words = out.items.filter((i) => i.kind === "text").map((i) => i.body);
    expect(words).toContain("Primary");
    expect(words).toContain("#0A1F44");
    expect(words).toContain("#F4C430");
  });
});
