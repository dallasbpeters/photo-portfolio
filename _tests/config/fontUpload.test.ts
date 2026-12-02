import { describe, expect, it } from "vitest";
import {
  fontFaceCss,
  fontFileType,
  guessCut,
  guessFamily,
} from "../../config/fontUpload.js";

describe("fontUpload", () => {
  it("reads weight and style from foundry file names", () => {
    expect(guessCut("AcmeSans-BoldItalic.woff2")).toEqual({
      style: "italic",
      weight: 700,
    });
    expect(guessCut("Acme_Sans_SemiBold.otf").weight).toBe(600);
    expect(guessCut("acme-sans-extralight.ttf").weight).toBe(200);
    expect(guessCut("Acme-300.woff").weight).toBe(300);
    expect(guessCut("Acme-Regular.woff2")).toEqual({
      style: "normal",
      weight: 400,
    });
  });

  it("names the family without its style words", () => {
    expect(guessFamily("AcmeSans-BoldItalic.woff2")).toBe("Acme Sans");
    expect(guessFamily("acme_grotesk_regular.ttf")).toBe("acme grotesk");
  });

  it("knows font files by extension only", () => {
    expect(fontFileType("a.WOFF2")).toBe("font/woff2");
    expect(fontFileType("a.otf")).toBe("font/otf");
    expect(fontFileType("a.zip")).toBeNull();
  });

  it("declares each cut as an @font-face", () => {
    const css = fontFaceCss("Acme Sans", [
      {
        format: "woff2",
        style: "normal",
        url: "https://x/a.woff2",
        weight: 400,
      },
      {
        format: "truetype",
        style: "italic",
        url: "https://x/b.ttf",
        weight: 700,
      },
    ]);
    expect(css.match(/@font-face/g)).toHaveLength(2);
    expect(css).toContain('font-family: "Acme Sans"');
    expect(css).toContain('format("truetype")');
    expect(css).toContain("font-style: italic");
  });
});
