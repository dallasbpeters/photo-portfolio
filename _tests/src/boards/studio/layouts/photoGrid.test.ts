import { describe, expect, it } from "vitest";
import { fontReady } from "../../../../../src/boards/studio/generators/vectorType";
import { layoutFrame } from "../../../../../src/boards/studio/layouts/layoutFrame";
import { columnsFor } from "../../../../../src/boards/studio/layouts/photoGrid";
import { socialLayoutsTool } from "../../../../../src/boards/studio/layouts/socialLayouts";
import {
  DEFAULT_PALETTE,
  defaultsOf,
} from "../../../../../src/boards/studio/tools";

const picture = () => {
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 8;
  return c as unknown as HTMLImageElement;
};

const MAIN = "https://example.com/main.jpg";
const MORE = ["https://example.com/a.jpg", "https://example.com/b.jpg"];
const values = {
  ...defaultsOf(socialLayoutsTool.params),
  layout: "photo-grid",
  photos: MORE.join(","),
};
const ctx = {
  height: 1000,
  image: picture(),
  images: [picture(), picture()],
  palette: DEFAULT_PALETTE,
  width: 1000,
};

describe("photo grid", () => {
  it("lays pictures out in nearly square cells", () => {
    expect(columnsFor(4, 1000, 1000)).toBe(2);
    expect(columnsFor(3, 3000, 1000)).toBe(3);
    expect(columnsFor(1, 1000, 1000)).toBe(1);
  });

  it("draws the main picture and every one of the more photos", () => {
    const svg = socialLayoutsTool.render(values, ctx);
    expect(svg.match(/<image /g)?.length).toBe(3);
  });

  it("makes each picture its own layer, at its own address", async () => {
    await fontReady("DM Sans", 800);
    await fontReady("DM Sans", 400);
    const frame = await layoutFrame({
      ctx,
      pictureUrl: MAIN,
      title: "Grid",
      tool: socialLayoutsTool,
      upload: async () => "https://example.com/piece.svg",
      values,
    });
    const urls = frame.items
      .filter((i) => i.kind === "reference" && i.width < 1000)
      .map((i) => i.imageUrl);
    expect(urls).toEqual([MAIN, ...MORE]);
  });
});
