import { afterEach, expect, it } from "vitest";
import { uprightChrome } from "../../../../src/boards/geometry/uprightChrome";

/**
 * A bar over a turned item stays upright and sits just outside the turned
 * item's outer box, measured in a real browser.
 */

let host: HTMLDivElement | null = null;
afterEach(() => host?.remove());

const place = (rotation: number, above: boolean) => {
  host = document.createElement("div");
  host.style.cssText = "position:absolute;left:300px;top:300px";
  const item = document.createElement("div");
  item.style.cssText = `position:absolute;left:0;top:0;width:200px;height:80px;transform:rotate(${rotation}deg)`;
  const bar = document.createElement("div");
  bar.style.cssText = "position:absolute;width:300px;height:30px";
  // As React writes it: plain numbers are pixels.
  const style = uprightChrome(
    { height: 80, rotation, width: 200 },
    "scale(1)",
    above
  );
  for (const [key, value] of Object.entries(style)) {
    (bar.style as unknown as Record<string, string>)[key] =
      typeof value === "number" ? `${value}px` : String(value);
  }
  item.append(bar);
  host.append(item);
  document.body.append(host);
  return {
    bar: bar.getBoundingClientRect(),
    item: item.getBoundingClientRect(),
  };
};

it("keeps the bar upright above a turned item", () => {
  const { bar, item } = place(70, true);
  // Upright: as wide and as tall as it was drawn.
  expect(Math.round(bar.width)).toBe(300);
  expect(Math.round(bar.height)).toBe(30);
  // At the left of the turned item's outer box, its gap above the top.
  expect(Math.round(bar.left)).toBe(Math.round(item.left));
  expect(Math.round(item.top - bar.bottom)).toBe(10);
});

it("keeps it upright below one turned the other way", () => {
  const { bar, item } = place(-135, false);
  expect(Math.round(bar.width)).toBe(300);
  expect(Math.round(bar.left)).toBe(Math.round(item.left));
  expect(Math.round(bar.top - item.bottom)).toBe(10);
});

it("is placed as before on an item that isn't turned", () => {
  expect(uprightChrome({ height: 80, width: 200 }, "scale(1)", true)).toEqual({
    transform: "scale(1) translateY(-10px)",
  });
});
