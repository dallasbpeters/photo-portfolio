import { describe, expect, it } from "vitest";
import { parseFrameConfig } from "../../../api/_lib/frameConfig.js";

it("keeps a designed frame's flattened picture through a save", () => {
  expect(
    parseFrameConfig({
      designed: true,
      renderKey: "1x2y3z.4k",
      renderUrl: "https://blob.example.com/boards/frames/frame.png",
    })
  ).toEqual({
    designed: true,
    renderKey: "1x2y3z.4k",
    renderUrl: "https://blob.example.com/boards/frames/frame.png",
  });
});

it("refuses a picture that isn't a public https address", () => {
  for (const renderUrl of [
    "blob:https://x/1",
    "javascript:alert(1)",
    "http://x/a.png",
  ]) {
    expect(
      parseFrameConfig({ designed: true, renderKey: "k", renderUrl })
    ).toEqual({ designed: true });
  }
});

describe("a frame's Studio settings", () => {
  it("keeps how a layout made it, long settings included", () => {
    const photos = Array.from(
      { length: 8 },
      (_, i) => `https://b.test/portfolio/photo-${i}-${"x".repeat(60)}.jpg`
    ).join(",");
    const config = parseFrameConfig({
      designed: true,
      studio: {
        image: "https://b.test/logo.svg",
        size: { h: 900, w: 1600 },
        tool: "guide-layouts",
        values: { layout: "guide-type", photos, theme: "dark" },
      },
    });
    expect(config?.studio).toEqual({
      image: "https://b.test/logo.svg",
      size: { h: 900, w: 1600 },
      tool: "guide-layouts",
      values: { layout: "guide-type", photos, theme: "dark" },
    });
  });

  it("drops a recipe that isn't one", () => {
    expect(parseFrameConfig({ studio: { tool: "Bad!" } })).toBeNull();
  });
});

it("keeps a frame's own colour and a card's side", () => {
  expect(parseFrameConfig({ cardSide: "back", fill: "#123456" })).toEqual({
    cardSide: "back",
    fill: "#123456",
  });
  expect(parseFrameConfig({ fill: "var(--kit-ink, #0a0a0a)" })).toEqual({
    fill: "var(--kit-ink, #0a0a0a)",
  });
  expect(parseFrameConfig({ cardSide: "top", fill: "red; x" })).toBeNull();
});
