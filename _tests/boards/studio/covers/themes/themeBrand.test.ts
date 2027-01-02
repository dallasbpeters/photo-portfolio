import { describe, expect, it } from "vitest";
import { facesIn } from "../../../../../boards/studio/covers/themes/themeBrand";
import type { TypefaceEntry } from "../../../../../config/brandKit";

const face = (
  name: string,
  role: string,
  weights: number[] = [],
  ref: string | null = `g:${name}`
): TypefaceEntry => ({ name, ref, role, weights });

describe("the faces a theme takes from a brand", () => {
  it("has titles, text and labels each in the brand's face for them", () => {
    const { cuts, faces } = facesIn({
      typefaces: [
        face("Geist", "body, accent", [400, 600]),
        face("Literata", "headline", [500]),
        face("Space Mono", "badge, status", [400, 700]),
      ],
    });
    expect(faces).toEqual({
      body: "g:Geist",
      headline: "g:Literata",
      mono: "g:Space Mono",
    });
    expect(cuts).toEqual({
      body: [400, 600],
      headline: [500],
      mono: [400, 700],
    });
  });

  it("puts labels in the body face of a brand with no mono face", () => {
    const { faces } = facesIn({
      typefaces: [face("Open Sauce", "body"), face("Fraunces", "headline")],
    });
    expect(faces.mono).toBe("g:Open Sauce");
  });

  it("uses the one face of a brand that has one for everything", () => {
    for (const role of ["headline", "mono"]) {
      const { faces } = facesIn({ typefaces: [face("Lota", role)] });
      expect(new Set(Object.values(faces))).toEqual(new Set(["g:Lota"]));
    }
  });

  it("has faces to fall back on where a brand has none that load", () => {
    const none = facesIn(null);
    expect(Object.values(none.faces).every(Boolean)).toBe(true);
    expect(facesIn({ typefaces: [face("Typed", "body", [], null)] })).toEqual(
      none
    );
  });
});
