import { describe, expect, it } from "vitest";
import { builtVersion } from "../../hooks/useNewVersion";

describe("builtVersion", () => {
  it("reads the build the page was made by", () => {
    expect(
      builtVersion('<head><meta name="build-id" content="dpl_8kQ2x"/></head>')
    ).toBe("dpl_8kQ2x");
    expect(builtVersion('<meta content="a1b2c3" name="build-id">')).toBe(
      "a1b2c3"
    );
  });

  it("finds nothing in a page without one, as in development", () => {
    expect(builtVersion('<meta name="build-id" content=""/>')).toBeNull();
    expect(builtVersion("<head><title>Photos</title></head>")).toBeNull();
  });
});
