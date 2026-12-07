import "../../../src/index.css";
import { expect, it } from "vitest";
import {
  createConcept,
  createConceptElement,
} from "../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../config/pageDesign.js";
import { isNavShell } from "../../../config/pageNavInset.js";
import { cleanPageSections } from "../../../config/pageSections.js";
import { renderSitePage } from "../../../src/sites/renderSitePage";

const PUBLIC_SANS = /^"?Public Sans/;

/**
 * A page whose canvas is only a side nav, as Unruly Authors' is: on the
 * published page the nav stays in view, the sections start at the top beside
 * it, and its fold button folds it.
 */

const handle = { ...createConceptElement("button"), text: "Fold" };
const link = { ...createConceptElement("button"), text: "The Wire" };
const nav = {
  ...createConceptElement("panel"),
  // Flex settings draw the panel in one more box (concept-flex-item).
  flex: { grow: 1, shrink: 1 },
  slots: {
    body: { elements: [link] },
    footer: {
      elements: [{ ...createConceptElement("button"), text: "Sign out" }],
    },
    hide: { elements: [handle] },
  },
  text: "",
};
const page: PageDesign = {
  boxes: { [nav.id]: { height: 240, width: 360, x: 24, y: 24 } },
  concept: { ...createConcept(), elements: [nav] },
  grid: {
    cells: { [nav.id]: { column: 1, columnSpan: 1, row: 1, rowSpan: 1 } },
    columns: "panel 1fr",
    enabled: true,
    gap: 0,
    rows: "1fr",
  },
  height: 900,
  kitId: null,
  sections: cleanPageSections([
    { heading: "The Wire", id: "a", placement: "section" },
    { heading: "On your desk", id: "b", placement: "section" },
  ]),
  version: 1,
  width: 1440,
};

it("calls a canvas with only a docked nav an app shell", () => {
  expect(isNavShell(page)).toBe(true);
  const other = createConceptElement("text");
  expect(
    isNavShell({
      ...page,
      concept: { ...page.concept, elements: [nav, other] },
    })
  ).toBe(false);
  expect(isNavShell({ ...page, sections: [] })).toBe(false);
});

it("keeps the nav in view beside the sections, and folds it", async () => {
  const html = await renderSitePage(
    { ...page, route: { description: "", home: true, slug: "x", title: "X" } },
    {
      inlinePreview: true,
      pageHref: () => "#",
      siteName: "",
      textFontRef: "g:Public Sans",
    }
  );
  const frame = document.createElement("iframe");
  frame.style.cssText = "width:1400px;height:700px";
  frame.srcdoc = html;
  document.body.append(frame);
  await new Promise((done) => frame.addEventListener("load", done));
  await new Promise((done) => setTimeout(done, 300));
  const doc = frame.contentDocument as Document;
  const win = frame.contentWindow as Window;
  const layer = doc.querySelector(
    `.site-layout--desktop [data-page-layer="${nav.id}"]`
  ) as HTMLElement;
  const first = doc.querySelector(".site-section") as HTMLElement;
  const navRight = layer.getBoundingClientRect().right;
  expect(navRight).toBeGreaterThan(0);
  // The first section starts at the top, right of the nav.
  expect(Math.round(first.getBoundingClientRect().top)).toBe(0);
  expect(first.getBoundingClientRect().left).toBeGreaterThanOrEqual(
    navRight - 1
  );
  // Section words read in the kit's body face, not the page's display font.
  expect(
    win.getComputedStyle(first.querySelector(".site-section__copy") as Element)
      .fontFamily
  ).toMatch(PUBLIC_SANS);
  // Scrolled down, the nav is still there.
  win.scrollTo(0, 600);
  await new Promise((done) => setTimeout(done, 50));
  expect(Math.round(layer.getBoundingClientRect().top)).toBe(0);

  // The fold button folds the panel and opens it again.
  const panel = doc.querySelector(
    ".site-layout--desktop .concept-panel"
  ) as HTMLElement;
  const trigger = panel.querySelector(".concept-panel__trigger") as HTMLElement;
  // It is one window tall: no shorter, and not the whole canvas either.
  expect(
    Math.abs(
      (
        panel.querySelector(".concept-panel__surface") as HTMLElement
      ).getBoundingClientRect().height - win.innerHeight
    )
  ).toBeLessThan(3);
  // Its body takes the room, so the footer sits at the window's bottom.
  const footer = panel.querySelector('[data-slot="footer"]') as HTMLElement;
  expect(win.innerHeight - footer.getBoundingClientRect().bottom).toBeLessThan(
    4
  );
  const openWidth = layer.getBoundingClientRect().width;
  trigger.click();
  expect(panel.querySelector(":scope > .concept-panel__inner")).toBeNull();
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  // Folded, its column narrows to the fold button, and the sections follow.
  await new Promise((done) => setTimeout(done, 100));
  expect(layer.getBoundingClientRect().width).toBeLessThan(openWidth / 2);
  expect(first.getBoundingClientRect().left).toBeLessThan(openWidth / 2);
  trigger.click();
  expect(panel.querySelector(":scope > .concept-panel__inner")).not.toBeNull();
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  frame.remove();
});

it("starts the sections under a breadcrumb bar beside the nav", async () => {
  const bar = {
    ...createConceptElement("navbar"),
    slots: {
      header: {
        elements: [{ ...createConceptElement("button"), text: "Home / Desk" }],
      },
    },
    text: "Crumbs",
  };
  const withBar: PageDesign = {
    ...page,
    boxes: {
      ...page.boxes,
      [bar.id]: { height: 60, width: 900, x: 400, y: 0 },
    },
    concept: { ...page.concept, elements: [nav, bar] },
  };
  expect(isNavShell(withBar)).toBe(true);
  const html = await renderSitePage(
    {
      ...withBar,
      route: { description: "", home: true, slug: "x", title: "X" },
    },
    { inlinePreview: true, pageHref: () => "#", siteName: "" }
  );
  const frame = document.createElement("iframe");
  frame.style.cssText = "width:1400px;height:700px";
  frame.srcdoc = html;
  document.body.append(frame);
  await new Promise((done) => frame.addEventListener("load", done));
  await new Promise((done) => setTimeout(done, 300));
  const doc = frame.contentDocument as Document;
  const win = frame.contentWindow as Window;
  const crumbs = doc.querySelector(
    `.site-layout--desktop [data-page-layer="${bar.id}"] .concept-navbar`
  ) as HTMLElement;
  const first = doc.querySelector(".site-section") as HTMLElement;
  expect(crumbs.getBoundingClientRect().height).toBeGreaterThan(0);
  expect(first.getBoundingClientRect().top).toBeGreaterThanOrEqual(
    crumbs.getBoundingClientRect().bottom - 1
  );
  const surface = doc.querySelector(
    ".site-layout--desktop .concept-panel__surface"
  ) as HTMLElement;
  expect(
    Math.abs(surface.getBoundingClientRect().height - win.innerHeight)
  ).toBeLessThan(3);
  // Sections sit close, as an app's do: no least height, little padding.
  const sections = [...doc.querySelectorAll<HTMLElement>(".site-section")];
  expect(
    Number.parseFloat(win.getComputedStyle(first).paddingTop)
  ).toBeLessThanOrEqual(40);
  expect(sections[0]?.getBoundingClientRect().height).toBeLessThan(
    win.innerHeight * 0.4
  );
  // The bar takes its own height, so the sections under it take clicks.
  const mid = sections[1]?.getBoundingClientRect();
  const hit = doc.elementFromPoint(
    (mid?.left ?? 0) + (mid?.width ?? 0) / 2,
    (mid?.top ?? 0) + 10
  );
  expect(sections[1]?.contains(hit)).toBe(true);
  // The panel with flex settings sits in its flex box.
  expect(surface.closest(".concept-flex-item")).not.toBeNull();
  frame.remove();
});

it("keeps the sidebar layout on a tablet-wide window", async () => {
  const html = await renderSitePage(
    { ...page, route: { description: "", home: true, slug: "x", title: "X" } },
    { pageHref: () => "#", quickPreview: true, siteName: "" }
  );
  const frame = document.createElement("iframe");
  frame.style.cssText = "width:800px;height:700px";
  frame.srcdoc = html;
  document.body.append(frame);
  await new Promise((done) => frame.addEventListener("load", done));
  await new Promise((done) => setTimeout(done, 300));
  const doc = frame.contentDocument as Document;
  const layer = doc.querySelector(
    `.site-layout--tablet [data-page-layer="${nav.id}"]`
  ) as HTMLElement;
  const first = doc.querySelector(".site-section") as HTMLElement;
  expect(layer.getBoundingClientRect().width).toBeGreaterThan(0);
  // Not under an empty first screen: at the top, beside the nav.
  expect(Math.round(first.getBoundingClientRect().top)).toBeLessThan(10);
  expect(first.getBoundingClientRect().left).toBeGreaterThanOrEqual(
    layer.getBoundingClientRect().right - 1
  );
  frame.remove();
});

it("starts the sections under a top bar, with no side nav at all", async () => {
  const bar = {
    ...createConceptElement("navbar"),
    slots: {
      header: {
        elements: [{ ...createConceptElement("button"), text: "Home" }],
      },
    },
    text: "Top",
  };
  const barOnly: PageDesign = {
    ...page,
    boxes: { [bar.id]: { height: 64, width: 1440, x: 0, y: 0 } },
    concept: { ...page.concept, elements: [bar] },
    grid: undefined,
  };
  expect(isNavShell(barOnly)).toBe(true);
  const html = await renderSitePage(
    {
      ...barOnly,
      route: { description: "", home: true, slug: "x", title: "X" },
    },
    { inlinePreview: true, pageHref: () => "#", siteName: "" }
  );
  const frame = document.createElement("iframe");
  frame.style.cssText = "width:1400px;height:700px";
  frame.srcdoc = html;
  document.body.append(frame);
  await new Promise((done) => frame.addEventListener("load", done));
  await new Promise((done) => setTimeout(done, 300));
  const doc = frame.contentDocument as Document;
  const drawn = doc.querySelector(
    `.site-layout--desktop [data-page-layer="${bar.id}"] .concept-navbar`
  ) as HTMLElement;
  const first = doc.querySelector(".site-section") as HTMLElement;
  // Not below an empty canvas: right under the bar.
  expect(first.getBoundingClientRect().top).toBeGreaterThanOrEqual(
    drawn.getBoundingClientRect().bottom - 1
  );
  expect(first.getBoundingClientRect().top).toBeLessThan(
    drawn.getBoundingClientRect().bottom + 40
  );
  frame.remove();
});
