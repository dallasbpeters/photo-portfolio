import { describe, expect, it } from "vitest";
import { EMPTY_KIT, sanitizeKitDoc } from "../../config/brandKit.js";
import { resolveKitDoc } from "../../config/brandKitInherit.js";

describe("public guide switch", () => {
  it("is off unless set to true", () => {
    expect(sanitizeKitDoc({}).publicGuide).toBe(false);
    expect(sanitizeKitDoc({ publicGuide: "yes" }).publicGuide).toBe(false);
    expect(sanitizeKitDoc({ publicGuide: true }).publicGuide).toBe(true);
  });

  it("is never inherited from the parent brand", () => {
    const parent = { ...EMPTY_KIT, publicGuide: true };
    expect(resolveKitDoc(EMPTY_KIT, parent).publicGuide).toBe(false);
    expect(
      resolveKitDoc({ ...EMPTY_KIT, publicGuide: true }, null).publicGuide
    ).toBe(true);
  });
});
