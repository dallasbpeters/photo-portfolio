import { describe, expect, it } from "vitest";
import { withCompositing } from "../../../../src/boards/studio/imageComposite";
import type { ImageTool } from "../../../../src/boards/studio/types";

const art: ImageTool = {
  blurb: "",
  id: "art",
  kind: "image",
  name: "Art",
  params: [],
  render: (_v, c) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${c.width}" height="${c.height}"><rect width="${c.width}" height="${c.height}" fill="red"/></svg>`,
};

/** A solid picture, black on the left and white on the right, as a photo is. */
const solidPicture = () => {
  const c = document.createElement("canvas");
  c.width = 100;
  c.height = 100;
  const g = c.getContext("2d") as CanvasRenderingContext2D;
  g.fillStyle = "#000";
  g.fillRect(0, 0, 50, 100);
  g.fillStyle = "#fff";
  g.fillRect(50, 0, 50, 100);
  return createImageBitmap(c);
};

const sides = async (svg: string) => {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = 100;
  c.height = 100;
  const g = c.getContext("2d") as CanvasRenderingContext2D;
  g.drawImage(img, 0, 0);
  const alpha = (x: number) => g.getImageData(x, 50, 1, 1).data[3];
  return { left: alpha(10), right: alpha(90) };
};

describe("masking the artwork with a picture", () => {
  it("masks by brightness when asked for transparency on a solid photo", async () => {
    const tool = withCompositing(art);
    const image = await solidPicture();
    const ctx = { height: 100, image, palette: [], width: 100 };
    const masked = await sides(tool.render({ artMask: "alpha" }, ctx));
    expect(masked.left).toBe(0);
    expect(masked.right).toBe(255);
  });
});
