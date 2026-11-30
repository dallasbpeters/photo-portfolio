import { useEffect, useRef } from "react";
import { afterEach, expect, it } from "vitest";
import { renderOffscreen } from "../../../../src/boards/canvas/renderOffscreen";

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
