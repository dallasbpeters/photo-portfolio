import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { page } from "vitest/browser";
import "../../../../src/index.css";
import "../../../../src/components/brandGuide/GuideHub.css";
import "../../../../src/components/brandGuide/GuideReel.css";

/**
 * The reel's large view fits a picture inside the window both ways, at its
 * own shape: a wide one was as tall as the box and ran off the right edge.
 */

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

const open = (w: number, h: number) => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <div className="guide-reel-large">
        <div className="guide-reel-large__piece">
          <figure className="hub-slot">
            <div
              className="hub-slot__picture"
              style={
                {
                  "--slot-ratio": w / h,
                  aspectRatio: `${w} / ${h}`,
                } as React.CSSProperties
              }
            />
          </figure>
        </div>
        <p className="guide-reel-large__caption">01 / 12</p>
      </div>
    )
  );
  return document.querySelector(".hub-slot__picture") as HTMLElement;
};

for (const [w, h, name] of [
  [1920, 1080, "a wide picture"],
  [1080, 1920, "a tall picture"],
  [1080, 1080, "a square"],
] as const) {
  it(`fits ${name} inside the window, at its shape`, async () => {
    await page.viewport(1000, 640);
    const picture = open(w, h);
    const box = picture.getBoundingClientRect();
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(1000);
    expect(box.bottom).toBeLessThanOrEqual(640);
    expect(box.width / box.height).toBeCloseTo(w / h, 1);
    // Fills the room one way or the other, not a thumbnail.
    expect(Math.max(box.width / 904, box.height / 500)).toBeGreaterThan(0.85);
  });
}
