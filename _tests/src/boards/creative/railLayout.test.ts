import "../../../../src/index.css";
import "../../../../src/boards/creative/CreativeEditor.css";
import "../../../../src/boards/creative/BrandPanel.css";
import { afterEach, describe, expect, it } from "vitest";

/**
 * The frame editor's one panel holds the brand's sections among its own.
 * The rail is a short, scrolling flex column: a section that shrank to fit
 * it spilled its contents over the sections below.
 */

let host: HTMLElement | null = null;

afterEach(() => {
  host?.remove();
  host = null;
});

const block = (height: number) => {
  const el = document.createElement("div");
  el.style.height = `${height}px`;
  return el;
};

describe("the frame editor's panel", () => {
  it("stacks the brand's sections above the next ones, never over them", () => {
    host = document.createElement("aside");
    host.className = "creative__rail";
    host.style.height = "300px";
    const brand = document.createElement("div");
    brand.className = "brand-panel";
    brand.append(block(400), block(400));
    const background = block(100);
    host.append(block(80), brand, background);
    document.body.append(host);

    const brandBox = brand.getBoundingClientRect();
    expect(brandBox.height).toBeGreaterThanOrEqual(800);
    expect(background.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      brandBox.bottom - 1
    );
  });
});
