import { afterEach, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { createConcept } from "../../../config/conceptDefaults.js";
import { cleanPageSections } from "../../../config/pageSections.js";
import { defaultStory } from "../../../config/pageStory.js";
import { renderSitePage } from "../../../src/sites/renderSitePage";

afterEach(() => {
  document.body.replaceChildren();
});

/** A dark page with near-black text: a Stage header's opening card, then a Story. */
const sitePage = () =>
  renderSitePage(
    {
      boxes: {},
      concept: {
        ...createConcept(),
        background: "#00181e",
        color: "#020402",
        elements: [],
      },
      height: 848,
      kitId: null,
      route: { description: "", home: true, slug: "home", title: "Home" },
      sections: cleanPageSections([
        {
          anchor: "menu",
          id: "menu",
          placement: "stage",
          stage: { frontCard: { sectionTitle: "Where knowledge acts" } },
        },
        {
          anchor: "story",
          id: "story",
          placement: "story",
          story: defaultStory(),
        },
      ]),
      version: 1,
      width: 1259,
    } as never,
    { pageHref: (slug) => slug, siteName: "Studio" }
  );

it("scrolls with the wheel past the opening card, into a readable Story", async () => {
  const html = await sitePage();
  const inner =
    new DOMParser()
      .parseFromString(html, "text/html")
      .querySelector("iframe")
      ?.getAttribute("srcdoc") ?? html;
  await page.viewport(1280, 800);
  const frame = document.createElement("iframe");
  frame.style.cssText = "width:1280px;height:800px;border:0;display:block";
  frame.srcdoc = inner;
  document.body.append(frame);
  await expect
    .poll(() => frame.contentDocument?.querySelector("[data-stage-front]"), {
      timeout: 20_000,
    })
    .toBeTruthy();
  const win = frame.contentWindow as Window;
  // The wheel over the opening card moves the page (it once froze it).
  await userEvent.wheel(frame, { delta: { y: 400 } });
  await userEvent.wheel(frame, { delta: { y: 400 } });
  await userEvent.wheel(frame, { delta: { y: 400 } });
  await expect.poll(() => win.scrollY).toBeGreaterThan(400);
  // The Story's words don't vanish into the dark ground.
  const story = frame.contentDocument?.querySelector(
    ".site-story"
  ) as HTMLElement;
  await expect
    .poll(() => win.getComputedStyle(story).color)
    .toBe("rgb(244, 246, 255)");
});
