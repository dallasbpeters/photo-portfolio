import { describe, expect, it } from "vitest";
import { EMPTY_KIT, sanitizeKitDoc } from "../../config/brandKit";
import { resolveKitDoc } from "../../config/brandKitInherit";
import { designMd } from "../../config/designMd";
import {
  cleanKitScreens,
  isPictureUrl,
  type KitScreen,
  MAX_SCREENS,
} from "../../config/kitScreens";

const screen: KitScreen = {
  dark: "/kits/viaskai/feature-screens/export-dark.webp",
  height: 1600,
  id: "export",
  light: "/kits/viaskai/feature-screens/export-light.webp",
  name: "Export",
  note: "A manuscript is approved, then leaves as Word or PDF.",
  width: 2400,
};

describe("kit screens", () => {
  it("keeps a screen with both pictures and its size", () => {
    expect(cleanKitScreens([screen])).toEqual([screen]);
  });

  it("drops one that lacks a name, a size or either picture", () => {
    expect(
      cleanKitScreens([
        { ...screen, name: " " },
        { ...screen, width: 0 },
        { ...screen, dark: "" },
        { ...screen, light: "javascript:alert(1)" },
        null,
      ])
    ).toEqual([]);
  });

  it("takes a path on this site or an https address, nothing else", () => {
    expect(isPictureUrl("/kits/a.webp")).toBe(true);
    expect(isPictureUrl("https://example.com/a.png")).toBe(true);
    expect(isPictureUrl("//example.com/a.png")).toBe(false);
    expect(isPictureUrl("/\\example.com/a.png")).toBe(false);
    expect(isPictureUrl("data:image/png;base64,AA")).toBe(false);
  });

  it("keeps the first of two with one id, and no more than the limit", () => {
    expect(
      cleanKitScreens([screen, { ...screen, name: "Again" }]).map((s) => s.name)
    ).toEqual(["Export"]);
    const many = Array.from({ length: MAX_SCREENS + 3 }, (_, i) => ({
      ...screen,
      id: `s${i}`,
    }));
    expect(cleanKitScreens(many)).toHaveLength(MAX_SCREENS);
  });

  it("is part of a kit, passed to a sub-brand, and in DESIGN.md", () => {
    const parent = sanitizeKitDoc({ screens: [screen] });
    expect(parent.screens).toEqual([screen]);
    expect(sanitizeKitDoc({}).screens).toEqual([]);
    expect(resolveKitDoc(EMPTY_KIT, parent).screens).toEqual([screen]);
    expect(
      designMd({ doc: parent, name: "viaskai", parentName: null, version: 1 })
    ).toContain("- **Export**: A manuscript is approved");
  });
});
