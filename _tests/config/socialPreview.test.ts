import { describe, expect, it } from "vitest";
import { brandMetaLine, cleanSocialBrand } from "../../config/socialPreview.js";

describe("brandMetaLine", () => {
  it("joins the parts a brand has and drops the rest", () => {
    expect(brandMetaLine("Research software", undefined, "12 followers")).toBe(
      "Research software · 12 followers"
    );
    expect(brandMetaLine(null, " ", "")).toBe("");
  });

  it("keeps category and location from a saved brand, never inventing them", () => {
    const brand = cleanSocialBrand({ name: "Viaskai", site: "viask.ai" });
    expect(brand?.location).toBeUndefined();
    expect(brandMetaLine(brand?.category, brand?.location)).not.toContain(
      "Austin"
    );
    expect(
      cleanSocialBrand({ category: "Software", location: "Glasgow", name: "V" })
    ).toMatchObject({ category: "Software", location: "Glasgow" });
  });
});
