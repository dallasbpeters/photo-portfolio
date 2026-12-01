import { describe, expect, it } from "vitest";
import { sizeFromTitle, sizeTitle } from "../../config/adLayout";
import {
  printAdSize,
  printLabel,
  printSizeId,
  printSizeProblem,
  printSpecOf,
} from "../../config/printSize";

describe("print sizes in inches", () => {
  it("turns inches and DPI into an ad size whose title round-trips", () => {
    const size = printAdSize(printSizeId({ dpi: 300, h: 10, w: 8 }));
    expect(size).toMatchObject({ group: "Print", h: 3000, w: 2400 });
    if (!size) {
      throw new Error("no size");
    }
    const title = sizeTitle(size);
    expect(title).toBe("Print · 8×10 in · 2400×3000");
    expect(sizeFromTitle(title)).toEqual({ h: 3000, w: 2400 });
    expect(printSpecOf(title)).toEqual({ dpi: 300, h: 10, w: 8 });
  });

  it("keeps fractional inches and a non-default DPI", () => {
    const size = printAdSize(printSizeId({ dpi: 150, h: 11, w: 8.5 }));
    expect(size).toMatchObject({ h: 1650, w: 1275 });
    const spec = size ? printSpecOf(sizeTitle(size)) : null;
    expect(spec && printLabel(spec)).toBe("8.5×11 in · 150 DPI");
  });

  it("reads older print presets at 300 DPI", () => {
    expect(printSpecOf("Print · Poster · 24×36 · 7200×10800")).toEqual({
      dpi: 300,
      h: 36,
      w: 24,
    });
  });

  it("ignores frames that are not print sizes", () => {
    expect(printSpecOf("Instagram · Post · square · 1080×1080")).toBeNull();
    expect(printSpecOf("My frame")).toBeNull();
    expect(printAdSize("instagram-post")).toBeNull();
  });

  it("refuses sizes it cannot print", () => {
    expect(printSizeProblem({ dpi: 300, h: 0.2, w: 8 })).not.toBeNull();
    expect(printSizeProblem({ dpi: 300, h: 120, w: 100 })).not.toBeNull();
    expect(printSizeProblem({ dpi: 300, h: 36, w: 24 })).toBeNull();
    expect(printAdSize("print-in:8x10@5000")).toBeNull();
  });
});
