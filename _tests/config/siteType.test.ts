import { describe, expect, it } from "vitest";
import { typographyVars } from "../../config/siteType";

/**
 * A linked brand kit gives the site its type scale. The faces are the ones
 * picked in site settings: when the kit's won, a font changed there showed
 * nowhere in the app.
 */
describe("a brand kit's typography on the site", () => {
  const typography = {
    body: { family: "Be Vietnam Pro", ref: "f:beVietnam-pro:Be Vietnam Pro" },
    headline: { family: "Oswald", ref: "g:Oswald" },
    kitName: "Dallas Peters Design",
    styles: [
      {
        case: "none",
        lineHeight: 1.1,
        name: "h1",
        size: 48,
        tracking: -0.02,
        weight: 700,
      },
    ],
  };

  it("leaves the fonts to site settings", () => {
    const vars = typographyVars(typography as never);
    expect(vars).not.toHaveProperty("--font-sans");
    expect(vars).not.toHaveProperty("--font-display");
  });

  it("still sets the kit's type scale", () => {
    const vars = typographyVars(typography as never);
    expect(vars["--type-h1-size"]).toBe("calc(var(--text-root) * 3)");
    expect(vars["--type-h1-weight"]).toBe("700");
  });
});
