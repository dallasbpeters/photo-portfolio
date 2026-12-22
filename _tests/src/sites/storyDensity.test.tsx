import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { createConcept } from "../../../config/conceptDefaults.js";
import { cleanPageSections } from "../../../config/pageSections.js";
import { defaultStory } from "../../../config/pageStory.js";
import { renderSitePage } from "../../../src/sites/renderSitePage";

const wait = (ms: number) =>
  new Promise<void>((r) => {
    setTimeout(r, ms);
  });

/** A dark Story whose first chapter spells a word, as the site draws it. */
const storyPage = () => {
  const story = { ...defaultStory(), colors: ["#e8e4dc"], count: 12_000 };
  story.chapters[0] = {
    ...story.chapters[0],
    formation: "word",
    word: "viaskai",
  };
  return renderSitePage(
    {
      boxes: {},
      concept: { ...createConcept(), background: "#0d1320", elements: [] },
      height: 300,
      kitId: null,
      route: { description: "", home: true, slug: "home", title: "Home" },
      sections: cleanPageSections([
        {
          anchor: "story",
          fill: { angle: 0, colors: ["#0d1320"], kind: "color" },
          id: "s",
          placement: "story",
          story,
        },
      ]),
      version: 1,
      width: 1280,
    } as never,
    { pageHref: (slug) => slug, siteName: "Studio" }
  );
};

/**
 * How filled the word is: of the pixels a solid word would cover, the
 * share particles light; and how many particles stray outside it.
 */
it("fills a word chapter densely, with few particles off the letters", async () => {
  await page.viewport(1280, 800);
  const frame = document.createElement("iframe");
  frame.style.cssText = "width:1280px;height:800px;border:0;display:block";
  frame.srcdoc = await storyPage();
  document.body.append(frame);
  try {
    await wait(2500);
    const doc = frame.contentDocument as Document;
    const win = frame.contentWindow as Window;
    const section = doc.querySelector(".site-story") as HTMLElement;
    win.scrollTo(0, section.getBoundingClientRect().top + win.scrollY);
    await wait(2500);
    const canvas = doc.querySelector(
      ".site-story__canvas"
    ) as HTMLCanvasElement;
    const { height, width } = canvas;
    // The same word, solid, where the runtime draws it.
    const solid = document.createElement("canvas");
    solid.width = width;
    solid.height = height;
    const c = solid.getContext("2d") as CanvasRenderingContext2D;
    let size = height * 0.4;
    c.font = `800 ${size}px system-ui, sans-serif`;
    size = Math.min(
      size,
      (size * width * 0.82) / c.measureText("viaskai").width
    );
    c.font = `800 ${size}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("viaskai", width / 2, height / 2);
    const mask = c.getImageData(0, 0, width, height).data;
    await vi.waitFor(
      () => {
        const lit = (
          canvas.getContext("2d") as CanvasRenderingContext2D
        ).getImageData(0, 0, width, height).data;
        let inside = 0;
        let filled = 0;
        let stray = 0;
        let total = 0;
        for (let i = 3; i < mask.length; i += 4) {
          const on = lit[i] > 0;
          total += on ? 1 : 0;
          if (mask[i] > 128) {
            inside += 1;
            filled += on ? 1 : 0;
          } else {
            stray += on ? 1 : 0;
          }
        }
        const coverage = filled / inside;
        const offShape = stray / Math.max(1, total);
        expect(coverage).toBeGreaterThan(0.45);
        expect(offShape).toBeLessThan(0.2);
      },
      { interval: 100, timeout: 5000 }
    );
  } finally {
    frame.remove();
  }
});
