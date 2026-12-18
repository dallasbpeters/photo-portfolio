import { describe, expect, it } from "vitest";
import {
  cleanBackdrop,
  hasBackdrop,
  MAX_GLOWS,
  NO_BACKDROP,
  newGlow,
  pictureOf,
  studioPicture,
} from "../../config/resumeBackdrop";
import { cleanStyle } from "../../config/resumePage";
import { RESUME_THEMES, withSetting } from "../../config/resumeThemes";

describe("cleanBackdrop", () => {
  it("fills what is missing from no backdrop at all", () => {
    expect(cleanBackdrop(undefined)).toEqual(NO_BACKDROP);
    expect(hasBackdrop(cleanBackdrop({}))).toBe(false);
  });

  it("keeps each setting within its range and to the choices a control offers", () => {
    const backdrop = cleanBackdrop({
      area: "ceiling",
      blur: 9999,
      edge: "bottom",
      edgeBlur: -4,
      edgeReach: 3,
      pictureOpacity: 50,
      wash: "lots",
    });
    expect(backdrop.area).toBe("page");
    expect(backdrop.blur).toBe(160);
    expect(backdrop.edge).toBe("bottom");
    expect(backdrop.edgeBlur).toBe(0);
    expect(backdrop.edgeReach).toBe(10);
    expect(backdrop.pictureOpacity).toBe(50);
    expect(backdrop.wash).toBe(NO_BACKDROP.wash);
  });

  it("drops glows without a color and keeps no more than the limit", () => {
    const glows = [
      { color: "not a color" },
      ...Array.from({ length: MAX_GLOWS + 2 }, (_, i) => newGlow(i, "#336699")),
    ];
    const backdrop = cleanBackdrop({ glows });
    expect(backdrop.glows.length).toBe(MAX_GLOWS - 1);
    expect(backdrop.glows.every((g) => g.color === "#336699")).toBe(true);
    expect(hasBackdrop(backdrop)).toBe(true);
  });

  it("keeps a Studio picture as it was picked, and nothing that isn't one", () => {
    const picture = studioPicture("mesh", { colors: "#ff0000,#00ff00" });
    expect(cleanBackdrop({ picture }).picture).toBe(picture);
    expect(pictureOf(picture)).toEqual({
      tool: "mesh",
      values: { colors: "#ff0000,#00ff00" },
    });
    expect(cleanBackdrop({ picture: "{nope" }).picture).toBe("");
    expect(cleanBackdrop({ picture: '{"tool":1}' }).picture).toBe("");
    expect(cleanBackdrop({ picture: "x".repeat(50_000) }).picture).toBe("");
  });
});

describe("backdrops in themes and styles", () => {
  it("every theme's backdrop is one cleanBackdrop keeps as it is", () => {
    for (const theme of RESUME_THEMES) {
      expect(cleanBackdrop(theme.style.backdrop), theme.id).toEqual(
        theme.style.backdrop
      );
    }
  });

  it("a stored style keeps its backdrop, cleaned", () => {
    const style = cleanStyle({ backdrop: { blur: 5000, glows: [] } });
    expect(style.backdrop?.blur).toBe(160);
  });

  it("setting a theme's own backdrop back forgets the change", () => {
    const aurora = RESUME_THEMES.find((t) => t.id === "aurora");
    const doc = { style: {}, theme: "aurora" };
    const changed = withSetting(doc, "backdrop", NO_BACKDROP);
    expect(changed.backdrop).toEqual(NO_BACKDROP);
    expect(
      withSetting(
        { style: changed, theme: "aurora" },
        "backdrop",
        structuredClone(aurora?.style.backdrop ?? NO_BACKDROP)
      )
    ).toEqual({});
  });
});
