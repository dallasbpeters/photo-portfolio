import { describe, expect, it } from "vitest";
import type { TypefaceEntry } from "../../config/brandKit.js";
import { conceptFontStack } from "../../config/conceptFont.js";
import {
  refreshTypefaceRefs,
  retargetTypeface,
  typefaceIds,
} from "../../config/typefaceBinding.js";

const general: TypefaceEntry = {
  id: "body",
  name: "General Sans",
  ref: "f:general-sans:General Sans",
  role: "body",
  weights: [400],
};
const openSauce = "g:Open Sauce Sans";
const derivedIdPattern = /^f[a-z0-9]+$/;

describe("typeface binding", () => {
  it("keeps stored ids and derives stable ones for legacy entries", () => {
    const legacy = { ...general, id: undefined };
    expect(typefaceIds([general])).toEqual(["body"]);
    expect(typefaceIds([legacy])).toEqual(typefaceIds([legacy]));
    expect(typefaceIds([legacy])[0]).toMatch(derivedIdPattern);
  });

  it("refreshes a tied face to the kit's current font", () => {
    const element = { fontFamily: "brand", fontRef: "g:Old", fontVar: "body" };
    const next = refreshTypefaceRefs({ look: element }, [general]);
    expect(next.look.fontRef).toBe(general.ref);
  });

  it("leaves untied faces and unchanged docs alone", () => {
    const doc = { look: { fontFamily: "brand", fontRef: "g:Other" } };
    expect(refreshTypefaceRefs(doc, [general])).toBe(doc);
  });

  it("moves tied faces and same-named faces to a new font, tying them", () => {
    const styles = [
      { look: { fontFamily: "brand", fontRef: general.ref } },
      { look: { fontFamily: "brand", fontRef: "g:Old", fontVar: "body" } },
      { look: { fontFamily: "brand", fontRef: "g:Space Mono" } },
    ];
    const next = retargetTypeface(styles, "body", general.ref, openSauce);
    expect(next[0].look).toEqual({
      fontFamily: "brand",
      fontRef: openSauce,
      fontVar: "body",
    });
    expect(next[1].look.fontRef).toBe(openSauce);
    expect(next[2]).toBe(styles[2]);
  });

  it("exports a tied face through its kit variable", () => {
    expect(conceptFontStack("brand", openSauce, undefined, "body")).toBe(
      'var(--kit-font-body, "Open Sauce Sans", ui-sans-serif, system-ui, sans-serif)'
    );
  });
});
