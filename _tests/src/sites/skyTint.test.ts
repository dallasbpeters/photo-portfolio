import { afterEach, expect, it } from "vitest";
import { runSky } from "../../../src/sites/skyRuntime";

const wait = (ms: number) =>
  new Promise<void>((r) => {
    setTimeout(r, ms);
  });

/** A cloud: white at the top, grey at the bottom, solid in the middle. */
const cloud = () => {
  const c = document.createElement("canvas");
  c.width = 200;
  c.height = 200;
  const ctx = c.getContext("2d") as CanvasRenderingContext2D;
  const g = ctx.createLinearGradient(0, 0, 0, 200);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(1, "#808080");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 200, 200);
  return c.toDataURL();
};

let stop: (() => void) | null = null;
afterEach(() => {
  stop?.();
  document.body.replaceChildren();
});

/** The sky drawn with one big cloud tinted, read back as its brightness. */
const brightness = async (tint: string) => {
  const section = document.createElement("section");
  section.style.cssText = "position:relative;width:600px;height:400px";
  const canvas = document.createElement("canvas");
  canvas.className = "site-sky__canvas";
  canvas.style.cssText = "width:600px;height:400px;display:block";
  section.append(canvas);
  const flat = ["#000000", "#000000", "#000000"];
  section.dataset.sky = JSON.stringify({
    count: 1,
    images: [cloud()],
    looks: { day: { stars: false, stops: flat, tint } },
    parallax: 0,
    size: 300,
    speed: 0,
    time: "day",
  });
  document.body.append(section);
  stop = runSky(section);
  await wait(800);
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  const { data, width, height } = ctx.getImageData(
    0,
    0,
    canvas.width,
    canvas.height
  );
  // The brightest and dimmest red in the lit part of the frame.
  let top = 0;
  let low = 255;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const r = data[(y * width + x) * 4];
      if (r > 20) {
        top = Math.max(top, r);
        low = Math.min(low, r);
      }
    }
  }
  return { low, top };
};

it("keeps a cloud's light and shade under a solid tint", async () => {
  const { low, top } = await brightness("#cbe3f9");
  // Shaded, not one flat color: the grey part stays darker than the white.
  expect(top - low).toBeGreaterThan(40);
});
