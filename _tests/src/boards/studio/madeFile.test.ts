import { describe, expect, it } from "vitest";
import { withCompositing } from "../../../../src/boards/studio/imageComposite";
import {
  fileForMade,
  hasPackedRaster,
} from "../../../../src/boards/studio/madeFile";
import { defaultsOf, IMAGE_TOOLS } from "../../../../src/boards/studio/tools";
import type { ImageTool } from "../../../../src/boards/studio/types";

/**
 * The rule: art is SVG and photos are photos. A file saved as SVG never
 * carries a raster inside it.
 */

const SIZE = { h: 60, w: 80 };
const PICTURE_NAME = /^art\.(webp|png)$/;
const svgOf = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60" viewBox="0 0 80 60">${body}</svg>`;
const ART = svgOf('<rect width="80" height="60" fill="#0d23bd"/>');

const art: ImageTool = {
  blurb: "",
  id: "art",
  kind: "image",
  name: "Art",
  params: [],
  render: () => ART,
  vector: true,
};

const picture = () => {
  const c = document.createElement("canvas");
  c.width = 40;
  c.height = 30;
  const g = c.getContext("2d") as CanvasRenderingContext2D;
  g.fillStyle = "#c33";
  g.fillRect(0, 0, 40, 30);
  return createImageBitmap(c);
};

/** A saved SVG file must not carry a raster. */
const expectNoRasterInSvg = async (file: File) => {
  if (file.type === "image/svg+xml") {
    expect(hasPackedRaster(await file.text())).toBe(false);
  }
};

describe("hasPackedRaster", () => {
  it("finds a PNG, JPEG or WebP packed into the file", () => {
    for (const type of ["png", "jpeg", "webp"]) {
      expect(
        hasPackedRaster(svgOf(`<image href="data:image/${type};base64,AAAA"/>`))
      ).toBe(true);
    }
    expect(
      hasPackedRaster(
        svgOf(
          '<image xlink:href="data:image/png;base64,AAAA" width="1" height="1"/>'
        )
      )
    ).toBe(true);
  });

  it("passes shapes, a nested SVG and a linked image", () => {
    expect(hasPackedRaster(ART)).toBe(false);
    expect(
      hasPackedRaster(svgOf('<image href="data:image/svg+xml;base64,AAAA"/>'))
    ).toBe(false);
    expect(
      hasPackedRaster(svgOf('<image href="https://example.com/a.webp"/>'))
    ).toBe(false);
  });
});

describe("fileForMade", () => {
  it("keeps a vector tool's pure art as SVG", async () => {
    const file = await fileForMade(art, ART, SIZE, "art");
    expect(file.type).toBe("image/svg+xml");
    expect(file.name).toBe("art.svg");
  });

  it("saves art blended over a photo as a picture, not an SVG", async () => {
    const tool = withCompositing(art);
    const ctx = { height: 60, image: await picture(), palette: [], width: 80 };
    const svg = tool.render({ artBlend: "multiply" }, ctx);
    expect(hasPackedRaster(svg)).toBe(true);
    const file = await fileForMade(tool, svg, SIZE, "art");
    expect(file.type).not.toBe("image/svg+xml");
    expect(["image/webp", "image/png"]).toContain(file.type);
    expect(file.name).toMatch(PICTURE_NAME);
  });

  it("saves a raster tool as a picture", async () => {
    const file = await fileForMade({ vector: false }, ART, SIZE, "shader");
    expect(["image/webp", "image/png"]).toContain(file.type);
  });

  it("never saves an SVG with a raster inside, for any vector tool", async () => {
    const image = await picture();
    const saves: Promise<void>[] = [];
    for (const tool of IMAGE_TOOLS.filter((t) => t.vector)) {
      const values = defaultsOf(tool.params);
      for (const ctx of [
        { height: 60, image: null, palette: ["#0d23bd", "#faf8f1"], width: 80 },
        { height: 60, image, palette: ["#0d23bd", "#faf8f1"], width: 80 },
      ]) {
        let svg: string;
        try {
          svg = tool.render(values, ctx);
        } catch {
          // A tool that can't draw in this setting saves nothing at all.
          continue;
        }
        saves.push(
          fileForMade(tool, svg, SIZE, tool.id).then(expectNoRasterInSvg)
        );
      }
    }
    await Promise.all(saves);
  });
});
