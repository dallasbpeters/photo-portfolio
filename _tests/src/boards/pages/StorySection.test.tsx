import { act } from "react";
import "../../../../src/index.css";
import { afterEach, expect, it } from "vitest";
import { page } from "vitest/browser";
import { createConcept } from "../../../../config/conceptDefaults.js";
import { cleanPageSections } from "../../../../config/pageSections.js";
import { defaultStory } from "../../../../config/pageStory.js";
import { setBuilderMode } from "../../../../src/boards/pages/builderMode";
import {
  cleanup,
  host,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";
import { siteDocument } from "../../../../src/sites/siteDocument";

afterEach(async () => {
  setBuilderMode("design");
  await cleanup();
});

it("draws a Story's particles on the canvas, with fields for each chapter", async () => {
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      {
        anchor: "story",
        id: "story",
        placement: "story",
        story: { ...defaultStory("Hello"), colors: ["#ff0000"] },
      },
    ]),
    version: 1,
    width: 900,
  });
  const section = host.querySelector<HTMLElement>(".site-story");
  expect(section?.querySelectorAll(".site-story__chapter")).toHaveLength(4);
  const canvas = section?.querySelector("canvas");
  // Particles are painted: some pixels of the field are not empty.
  await expect
    .poll(
      () => {
        const ctx = canvas?.getContext("2d");
        if (!(canvas?.width && ctx)) {
          return 0;
        }
        const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let lit = 0;
        for (let i = 3; i < px.length; i += 4) {
          lit += px[i] > 0 ? 1 : 0;
        }
        return lit;
      },
      { interval: 100, timeout: 5000 }
    )
    .toBeGreaterThan(100);
  await expect
    .element(page.getByText("Particle shape", { exact: true }).first())
    .toBeInTheDocument();
});

it("starts the published page's Story fields from its own script", () => {
  const html = siteDocument({
    background: "#000",
    css: "",
    layouts: [
      {
        breakpoint: "desktop",
        html: '<section class="site-story" data-story="{}"><canvas class="site-story__canvas"></canvas></section>',
      },
    ],
    route: { description: "", home: true, slug: "home", title: "Home" },
    siteName: "Studio",
    stylesheets: [],
  } as never);
  expect(html).toContain('querySelectorAll(".site-story[data-story]")');
  expect(html).toContain("site-story__stage");
});

it("offers the Studio for every Stage Menu card's background", async () => {
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      { anchor: "menu", id: "menu", placement: "stage", stage: {} },
    ]),
    version: 1,
    width: 900,
  });
  // The card's picture settings are folded under its words: open them.
  await page
    .getByText("Picture and background", { exact: true })
    .first()
    .click();
  await expect
    .element(
      page
        .getByRole("button", { name: "Make a background in the Studio" })
        .first()
    )
    .toBeInTheDocument();
});

it("gives a button in a section's slot a Link field", async () => {
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      {
        anchor: "about",
        heading: "About",
        id: "about",
        placement: "section",
        slot: { elements: [{ id: "b", kind: "button", text: "Book a call" }] },
      },
    ]),
    version: 1,
    width: 900,
  });
  // Words, links and what reads the CMS are Content mode's: the button
  // clicked on the canvas shows its own.
  await act(() => setBuilderMode("content"));
  const button = document.querySelector<HTMLElement>('[data-element-id="b"]');
  if (!button) {
    throw new Error("The button is not drawn");
  }
  const at = button.getBoundingClientRect();
  await act(() => {
    button.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        button: 0,
        clientX: at.left + 4,
        clientY: at.top + 4,
      })
    );
  });
  await expect
    .poll(() =>
      document.querySelector('.page-builder__inspector [aria-label="Link"]')
    )
    .toBeTruthy();
  // And nothing of its look: no fonts, no kit style to pick.
  expect(
    document.querySelector(
      '.page-builder__inspector [aria-label="button style"]'
    )
  ).toBeNull();
  // Design mode has the link and the words too: this button's are typed by
  // hand, and only what the CMS fills is left to Content mode.
  await act(() => setBuilderMode("design"));
  await expect
    .poll(() =>
      document.querySelector('.page-builder__inspector [aria-label="Link"]')
    )
    .toBeTruthy();
});

it("draws each Story chapter at its own height and width", async () => {
  const story = defaultStory();
  story.chapters[0] = { ...story.chapters[0], height: 200, width: 30 };
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      { anchor: "story", id: "story", placement: "story", story },
    ]),
    version: 1,
    width: 900,
  });
  const [first, second] = host.querySelectorAll<HTMLElement>(
    ".site-story__chapter"
  );
  expect(first.offsetHeight).toBeGreaterThan(second.offsetHeight * 1.5);
  const copy = first.querySelector<HTMLElement>(".site-story__copy");
  expect(copy?.style.width ?? "").toBe("");
  expect(first.style.getPropertyValue("--chapter-width")).toBe("30%");
  await expect
    .element(page.getByText("Chapter height (% of screen)").first())
    .toBeInTheDocument();
});

it("lets a canvas component fill a slot set to fill, keeping its shape", async () => {
  // Room for the canvas beside both panels (PANEL_LEAST).
  await page.viewport(1440, 900);
  const artwork = {
    canvasComponent: {
      height: 50,
      id: "art",
      kitId: "kit",
      layers: [
        {
          body: "Hi",
          height: 50,
          kind: "note",
          lid: "l1",
          width: 100,
          x: 0,
          y: 0,
        },
      ],
      name: "Artwork",
      placement: {},
      props: [],
      updatedAt: "",
      width: 100,
    },
    // Set to grow, as a filling item is: it sits in its own box.
    flex: { grow: 1, shrink: 1 },
    id: "art-1",
    kind: "canvas",
    text: "Artwork",
  };
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      {
        anchor: "shot",
        heading: "Shot",
        id: "shot",
        placement: "section",
        slot: { align: "center", elements: [artwork], fill: true },
      },
    ]),
    version: 1,
    width: 900,
  });
  const items = host.querySelector<HTMLElement>("#shot .concept-slot__items");
  const art = items?.querySelector<HTMLElement>(".review-canvas-component");
  await expect
    .poll(() => Math.round(art?.getBoundingClientRect().width ?? 0))
    .toBe(Math.round(items?.getBoundingClientRect().width ?? -1));
  const width = art?.getBoundingClientRect().width ?? 0;
  expect(width).toBeGreaterThan(100);
  expect(art?.getBoundingClientRect().height).toBeCloseTo(width / 2, 0);
});

it("sets a Story's heading and body fonts and sizes", async () => {
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      {
        anchor: "story",
        bodyFont: { fontFamily: "Georgia", fontSize: 22, lineHeight: 1.6 },
        headingFont: { fontFamily: "Georgia", fontSize: 90, fontWeight: 300 },
        id: "story",
        placement: "story",
        story: defaultStory(),
      },
    ]),
    version: 1,
    width: 900,
  });
  const heading = host.querySelector<HTMLElement>(".site-story__chapter h2");
  const body = host.querySelector<HTMLElement>(".site-story__chapter p");
  expect(heading?.style.fontSize).toBe("min(90px, 14cqi)");
  expect(heading?.style.fontFamily).toContain("Georgia");
  expect(heading?.style.fontWeight).toBe("300");
  expect(body?.style.fontSize).toBe("min(22px, 6cqi)");
  expect(body?.style.lineHeight).toBe("1.6");
  await expect
    .element(page.getByText("Chapter heading font").first())
    .toBeInTheDocument();
});

it("draws a Sky behind the published page, with its time switch", async () => {
  const { renderSitePage } = await import(
    "../../../../src/sites/renderSitePage"
  );
  const html = await renderSitePage(
    {
      boxes: {},
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: null,
      route: { description: "", home: true, slug: "home", title: "Home" },
      sections: cleanPageSections([
        { anchor: "about", heading: "About", id: "a", placement: "section" },
        {
          anchor: "sky",
          id: "sky",
          placement: "sky",
          sky: { switcher: true, time: "dusk" },
        },
      ]),
      version: 1,
      width: 1200,
    } as never,
    { pageHref: (slug: string) => slug, siteName: "Studio" }
  );
  expect(html).toContain('querySelectorAll(".site-sky[data-sky]")');
  expect(html).toContain("position:fixed");
  expect(html).toContain("data-sky-cycle");
});

it("draws the Sky behind the page in the builder, with its fields", async () => {
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      { anchor: "sky", id: "sky", placement: "sky", sky: { time: "night" } },
    ]),
    version: 1,
    width: 900,
  });
  const sky = host.querySelector<HTMLElement>(".site-sky");
  // Behind the whole page, as on the site (SkyBehindPage.test.tsx).
  expect(sky && getComputedStyle(sky).position).toBe("absolute");
  expect(sky?.querySelector("canvas")).not.toBeNull();
  await expect
    .element(page.getByText("Clouds from the collection").first())
    .toBeInTheDocument();
});

it("draws a Story's background picture and shader behind its particles", async () => {
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      {
        anchor: "story",
        fill: { angle: 0, colors: ["#ff0000"], kind: "color" },
        id: "story",
        image: {
          fit: "cover",
          opacity: 80,
          position: "center",
          url: "https://example.com/sky.png",
        },
        placement: "story",
        shader: {
          id: "stock-Grain",
          layers: [{ id: "grain", name: "Grain", props: {} }],
          name: "Grain",
        },
        story: defaultStory(),
      },
    ]),
    version: 1,
    width: 900,
  });
  const stage = host.querySelector(".site-story .site-story__stage");
  expect(stage?.querySelector(".site-section__image")).not.toBeNull();
  expect(stage?.querySelector(".site-section__shader")).not.toBeNull();
  const story = host.querySelector<HTMLElement>(".site-story");
  expect(story && getComputedStyle(story).backgroundColor).toBe(
    "rgb(255, 0, 0)"
  );
});

it("offers one width, heading, body and color for all sections", async () => {
  await mount(
    {
      boxes: {},
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: null,
      sections: cleanPageSections([
        { anchor: "a", heading: "A", id: "a", placement: "section" },
        { anchor: "b", heading: "B", id: "b", placement: "section" },
      ]),
      version: 1,
      width: 900,
    },
    { pick: false }
  );
  await Promise.all(
    ["All sections", "Heading font", "Body font"].map((label) =>
      expect
        .element(page.getByText(label, { exact: true }).first())
        .toBeInTheDocument()
    )
  );
  // The color well names itself in its own markup.
  expect(document.body.innerHTML).toContain("Text color, every section");
});

it("draws a chapter's eyebrow and link, as a section does", async () => {
  const story = defaultStory("Hello");
  const [first, ...rest] = story.chapters;
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      {
        anchor: "story",
        bodyFont: { fontFamily: "Courier New, monospace" },
        id: "story",
        placement: "story",
        story: {
          ...story,
          chapters: [
            {
              ...first,
              eyebrow: "Trusted by teams at",
              href: "#contact",
              linkLabel: "Talk to us",
            },
            ...rest,
          ],
        },
      },
    ]),
    version: 1,
    width: 900,
  });
  const chapter = host.querySelector(".site-story__chapter");
  expect(chapter?.querySelector(".site-section__eyebrow")?.textContent).toBe(
    "Trusted by teams at"
  );
  const link = chapter?.querySelector<HTMLAnchorElement>(".site-story__link");
  expect(link?.textContent).toBe("Talk to us");
  // In the body's face, as the chapter's words are, not the page's.
  const face = (el: Element | null | undefined) =>
    el ? getComputedStyle(el).fontFamily : "";
  const body = chapter?.querySelector(
    ".site-story__copy > p:not(.site-section__eyebrow)"
  );
  expect(face(link)).toBe(face(body));
  expect(face(chapter?.querySelector(".site-section__eyebrow"))).toBe(
    face(body)
  );
  expect(link?.getAttribute("href")).toBe("#contact");
});

it("gives one chapter's eyebrow its own font, over the Story's", async () => {
  // Room for the canvas beside both panels (PANEL_LEAST).
  await page.viewport(1440, 900);
  const story = defaultStory("Hello");
  const [first, second] = story.chapters;
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      {
        anchor: "story",
        eyebrowFont: { color: "#112233", fontSize: 12 },
        id: "story",
        placement: "story",
        story: {
          ...story,
          chapters: [
            { ...first, eyebrow: "Shared" },
            {
              ...second,
              eyebrow: "Next step",
              eyebrowFont: { color: "#ff0000", fontSize: 30, junk: [] },
            },
            ...story.chapters.slice(2),
          ],
        },
      },
    ]),
    version: 1,
    width: 900,
  });
  const eyebrows = [
    ...host.querySelectorAll<HTMLElement>(".site-story .site-section__eyebrow"),
  ];
  const shared = eyebrows.find((e) => e.textContent === "Shared");
  const own = eyebrows.find((e) => e.textContent === "Next step");
  expect(shared && getComputedStyle(shared).color).toBe("rgb(17, 34, 51)");
  expect(own && getComputedStyle(own).color).toBe("rgb(255, 0, 0)");
  // The canvas fits type to the shrunk page, so sizes are compared, not read.
  const size = (el?: HTMLElement) =>
    Number.parseFloat(el ? getComputedStyle(el).fontSize : "0");
  expect(size(own)).toBeGreaterThan(size(shared));
  await expect
    .element(page.getByText("This chapter's own fonts").first())
    .toBeInTheDocument();
});
