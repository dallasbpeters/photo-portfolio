import { describe, expect, it, vi } from "vitest";

/**
 * A filter keeps the picture's own clear parts: a shader draws every pixel
 * solid, so a PNG with a clear background came back on black.
 */

const solid = (w: number, h: number): Promise<Blob> => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d") as CanvasRenderingContext2D;
  g.fillStyle = "#000";
  g.fillRect(0, 0, w, h);
  return new Promise((r) => c.toBlob((b) => r(b as Blob), "image/png"));
};

vi.mock("../../../boards/canvas/renderShaderStack", () => ({
  // The shader's output: every pixel solid black, as a real one draws it.
  renderShaderStack: (
    _config: unknown,
    _url: string,
    size: { height: number; width: number }
  ) => solid(size.width, size.height),
  SHADER_EXPORT_MAX: 4096,
}));

const { flattenFilter } = await import("../../../boards/filters/filterRender");

/** A 40×20 PNG: the left half red, the right half clear. */
const halfClear = async (): Promise<string> => {
  const c = document.createElement("canvas");
  c.width = 40;
  c.height = 20;
  const g = c.getContext("2d") as CanvasRenderingContext2D;
  g.fillStyle = "#f00";
  g.fillRect(0, 0, 20, 20);
  const blob = await new Promise<Blob>((r) =>
    c.toBlob((b) => r(b as Blob), "image/png")
  );
  return URL.createObjectURL(blob);
};

const alphaAt = async (blob: Blob, x: number, y: number): Promise<number> => {
  const bitmap = await createImageBitmap(blob);
  const c = document.createElement("canvas");
  c.width = bitmap.width;
  c.height = bitmap.height;
  const g = c.getContext("2d") as CanvasRenderingContext2D;
  g.drawImage(bitmap, 0, 0);
  return g.getImageData(x, y, 1, 1).data[3] ?? -1;
};

const def = { controls: [], effects: [], id: "test" } as never;

describe("flattenFilter", () => {
  it("keeps the clear background clear, not black", async () => {
    const url = await halfClear();
    const out = await flattenFilter(def, { id: "test", values: {} }, url);
    expect(await alphaAt(out, 5, 10)).toBe(255);
    expect(await alphaAt(out, 35, 10)).toBe(0);
  });

  it("keeps it clear at a part mix too", async () => {
    const url = await halfClear();
    const out = await flattenFilter(
      def,
      { id: "test", mix: 0.5, values: {} },
      url
    );
    expect(await alphaAt(out, 5, 10)).toBe(255);
    expect(await alphaAt(out, 35, 10)).toBe(0);
  });
});
