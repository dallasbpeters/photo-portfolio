import { useEffect, useRef } from "react";
import { afterEach, expect, it } from "vitest";
import {
  atSize,
  renderOffscreen,
} from "../../../../src/boards/canvas/renderOffscreen";

/**
 * A render comes back at the size asked for, on a high-density screen too.
 * The stand-in draws the way the shader library does: its canvas is its box
 * times the screen's pixel density.
 */

function DensityCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) {
      return;
    }
    const density = window.devicePixelRatio;
    canvas.width = Math.round(canvas.clientWidth * density);
    canvas.height = Math.round(canvas.clientHeight * density);
    const g = canvas.getContext("2d");
    if (g) {
      g.fillStyle = "#c00";
      g.fillRect(0, 0, canvas.width, canvas.height);
    }
  }, []);
  return (
    <canvas
      ref={ref}
      style={{ display: "block", height: "100%", width: "100%" }}
    />
  );
}

const real = window.devicePixelRatio;
afterEach(() => {
  Object.defineProperty(window, "devicePixelRatio", {
    configurable: true,
    value: real,
  });
});

it("gives a 2288×1287 picture on a 2× screen, not 4576×2574", async () => {
  Object.defineProperty(window, "devicePixelRatio", {
    configurable: true,
    value: 2,
  });
  const blob = await renderOffscreen(<DensityCanvas />, {
    height: 1287,
    width: 2288,
  });
  const picture = await createImageBitmap(blob);
  expect([picture.width, picture.height]).toEqual([2288, 1287]);
});

it("gives a 3000-wide picture on a 2× screen, past half the capture limit", async () => {
  Object.defineProperty(window, "devicePixelRatio", {
    configurable: true,
    value: 2,
  });
  const blob = await renderOffscreen(<DensityCanvas />, {
    height: 3000,
    width: 3000,
  });
  const picture = await createImageBitmap(blob);
  expect([picture.width, picture.height]).toEqual([3000, 3000]);
});

/** Black and white columns, one pixel each: the hardest edges there are. */
const stripes = async (width: number, height: number): Promise<Blob> => {
  const canvas = new OffscreenCanvas(width, height);
  const g = canvas.getContext("2d");
  if (!g) {
    throw new Error("no canvas");
  }
  for (let x = 0; x < width; x += 1) {
    g.fillStyle = x % 2 ? "#fff" : "#000";
    g.fillRect(x, 0, 1, height);
  }
  return await canvas.convertToBlob({ type: "image/png" });
};

const greys = async (blob: Blob): Promise<number> => {
  const bitmap = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const g = canvas.getContext("2d");
  if (!g) {
    throw new Error("no canvas");
  }
  g.drawImage(bitmap, 0, 0);
  const { data } = g.getImageData(0, 1, bitmap.width, 1);
  let count = 0;
  // The last columns are filled from a stretched copy, so they are left out.
  for (let x = 0; x < bitmap.width - 2; x += 1) {
    const value = data[x * 4] ?? 0;
    if (value > 8 && value < 247) {
      count += 1;
    }
  }
  return count;
};

it("keeps a capture's own pixels when it is a pixel off the size asked", async () => {
  const out = await atSize(await stripes(199, 40), { height: 40, width: 200 });
  const bitmap = await createImageBitmap(out);
  expect([bitmap.width, bitmap.height]).toEqual([200, 40]);
  expect(await greys(out)).toBe(0);
});

it("hands back a capture that is already the size asked", async () => {
  const blob = await stripes(200, 40);
  expect(await atSize(blob, { height: 40, width: 200 })).toBe(blob);
});
