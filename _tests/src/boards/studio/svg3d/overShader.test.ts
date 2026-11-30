import { expect, it, vi } from "vitest";

const png = (color: string | null) => {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d");
  if (g && color) {
    g.fillStyle = color;
    g.fillRect(16, 16, 32, 32);
  }
  return new Promise<Blob>((resolve) =>
    c.toBlob((b) => resolve(b as Blob), "image/png")
  );
};

// The shader drawn as a plain red field: the test is of what sits on what.
vi.mock("../../../../../src/boards/canvas/renderShaderStack", () => ({
  renderShaderStack: async () => {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const g = c.getContext("2d") as CanvasRenderingContext2D;
    g.fillStyle = "#ff0000";
    g.fillRect(0, 0, 64, 64);
    return await new Promise<Blob>((resolve) =>
      c.toBlob((b) => resolve(b as Blob), "image/png")
    );
  },
}));
const { overShader } = await import(
  "../../../../../src/boards/studio/svg3d/overShader"
);

const pixel = async (blob: Blob, x: number, y: number) => {
  const img = await createImageBitmap(blob);
  const g = document.createElement("canvas").getContext("2d");
  if (!g) {
    throw new Error("no 2d");
  }
  g.canvas.width = 64;
  g.canvas.height = 64;
  g.drawImage(img, 0, 0);
  return [...g.getImageData(x, y, 1, 1).data];
};

it("draws the shader behind the solid, the solid over it", async () => {
  const out = await overShader(
    { id: "s", layers: [], name: "Red" },
    await png("#0000ff"),
    { h: 64, w: 64 }
  );
  // Where the solid is clear, the shader; where it is drawn, the solid.
  expect(await pixel(out, 2, 2)).toEqual([255, 0, 0, 255]);
  expect(await pixel(out, 32, 32)).toEqual([0, 0, 255, 255]);
});
