import "../../../../src/index.css";
import "../../../../src/components/review/ConceptEffects.css";
import { expect, it } from "vitest";
import { runScrollEffects } from "../../../../src/components/review/scrollEffects";
import { siteDocument } from "../../../../src/sites/siteDocument";

/** The vertical part of a layer's translate (a lone value is x only). */
const shiftY = (node: HTMLElement): number =>
  Number.parseFloat(node.style.translate.split(" ")[1] ?? "0");

const layer = (setting: object, top: number) => {
  const node = document.createElement("div");
  node.dataset.fxScroll = JSON.stringify(setting);
  node.style.cssText = `position:absolute;left:0;top:${top}px;width:100px;height:100px`;
  return node;
};

it("moves parallax layers, pins sticky ones and plays scroll poses", async () => {
  const page = document.createElement("div");
  page.style.cssText = "position:relative;height:5000px";
  const slow = layer({ speed: 50 }, 2000);
  const pinned = layer({ sticky: { distance: 300, top: 0 } }, 1000);
  const fading = layer(
    { from: { opacity: 100, y: 0 }, to: { opacity: 0, y: -200 } },
    1000
  );
  fading.dataset.fx = "";
  fading.style.transition = "none";
  page.append(slow, pinned, fading);
  document.body.append(page);
  const stop = runScrollEffects(page, window);
  try {
    const at = (y: number) => {
      window.scrollTo(0, page.offsetTop + y);
      return new Promise((done) =>
        requestAnimationFrame(() => setTimeout(done))
      );
    };
    await at(0);
    expect(shiftY(pinned)).toBe(0);
    // A layer below the window's centre at half speed is drawn higher.
    expect(shiftY(slow)).toBeLessThan(0);

    await at(1100);
    // Stuck at the top: pushed down by how far it would have gone past.
    expect(shiftY(pinned)).toBe(100);
    await at(2000);
    expect(shiftY(pinned)).toBe(300);

    // Halfway through the window, the fade is part way.
    await at(1000 - window.innerHeight / 2);
    const fade = Number(fading.style.getPropertyValue("--fx-scroll-o"));
    expect(fade).toBeGreaterThan(0);
    expect(fade).toBeLessThan(1);
    // The fade reaches the drawn layer.
    expect(Number(getComputedStyle(fading).opacity)).toBeCloseTo(fade, 2);
    // The same scroll position always draws the same pose.
    const moved = fading.style.translate;
    await at(0);
    await at(1000 - window.innerHeight / 2);
    expect(fading.style.translate).toBe(moved);
  } finally {
    stop();
    page.remove();
    window.scrollTo(0, 0);
  }
});

it("publishes the scroll script only when a layer scrolls", () => {
  const page = (html: string) =>
    siteDocument({
      background: "#fff",
      css: "",
      layouts: [{ breakpoint: "desktop", html }],
      route: { description: "", home: true, slug: "home", title: "Home" },
      siteName: "Site",
      stylesheets: [],
    });
  expect(page('<div data-fx="">Hi</div>')).not.toContain("(document,window)");
  const moving = page(`<div data-fx="" data-fx-scroll='{"speed":50}'>Hi</div>`);
  expect(moving).toContain("data-fx-scroll");
  expect(moving).toContain("(document,window)");
});
