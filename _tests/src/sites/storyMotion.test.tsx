import { expect, it } from "vitest";
import { page } from "vitest/browser";
import { createConcept } from "../../../config/conceptDefaults.js";
import { cleanPageSections } from "../../../config/pageSections.js";
import { defaultStory } from "../../../config/pageStory.js";
import { renderSitePage } from "../../../src/sites/renderSitePage";

const wait = (ms: number) =>
  new Promise<void>((r) => {
    setTimeout(r, ms);
  });

/** A dark Story, its first chapter a stream, drawn as the site draws it. */
const storyPage = () => {
  const story = {
    ...defaultStory(),
    colors: ["#e8e4dc", "#7fb8a6", "#d9774f"],
  };
  story.chapters[0] = { ...story.chapters[0], formation: "stream" };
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

/** Which pixels of the field are painted. */
const painted = (canvas: HTMLCanvasElement) => {
  const ctx = canvas.getContext("2d");
  return ctx ? ctx.getImageData(0, 0, canvas.width, canvas.height).data : [];
};

it("keeps a Story moving and lets the pointer push its particles away", async () => {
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
    await wait(800);
    const canvas = doc.querySelector(
      ".site-story__canvas"
    ) as HTMLCanvasElement;
    const before = painted(canvas);
    // Under suite load, a rendered frame can take longer than a second to
    // arrive. Keep checking the same pixels until motion is observable.
    await expect
      .poll(
        () => {
          const after = painted(canvas);
          let moved = 0;
          for (let i = 3; i < before.length; i += 4) {
            moved += before[i] > 0 === after[i] > 0 ? 0 : 1;
          }
          return moved;
        },
        { interval: 100, timeout: 5000 }
      )
      .toBeGreaterThan(1000);
    // One pointer move every 40ms, in order: each waits for the one before.
    await [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].reduce(
      (previous, step) =>
        previous.then(() => {
          doc.dispatchEvent(
            new PointerEvent("pointermove", {
              clientX: 600 + step * 4,
              clientY: 420,
            })
          );
          return wait(40);
        }),
      Promise.resolve()
    );
    const scale = canvas.width / canvas.getBoundingClientRect().width;
    /** Painted pixels in the 40px square under the pointer. */
    const lit = () => {
      const data = painted(canvas);
      let count = 0;
      for (let y = 400; y < 440; y += 1) {
        for (let x = 630; x < 670; x += 1) {
          const at =
            (Math.round(y * scale) * canvas.width + Math.round(x * scale)) * 4;
          count += data[at + 3] > 0 ? 1 : 0;
        }
      }
      return count;
    };
    // Nothing is left under the pointer: it pushed them all aside. The pointer
    // stays where it stopped, so on a slow run this only takes more frames.
    await expect.poll(lit, { interval: 100, timeout: 5000 }).toBe(0);
  } finally {
    frame.remove();
  }
});
