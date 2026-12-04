import { expect, it } from "vitest";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import { cleanPageSections } from "../../../../config/pageSections.js";
import { STAGE_MODULE_PATH } from "../../../../config/stageHeader.js";
import { asStageHeader } from "../../../../src/boards/pages/StageHeaderConvert";
import { renderSitePage } from "../../../../src/sites/renderSitePage";

const menuProps = {
  button: { label: "Menu" },
  links: [{ label: "Mission", link: "#mission", tint: "#0d23bd" }],
  page: { scale: 0.98, tilt: 10 },
};

const blank = (extra: Partial<PageDesign> = {}): PageDesign => ({
  boxes: {},
  concept: { ...createConcept(), elements: [] },
  height: 600,
  kitId: null,
  version: 1,
  width: 900,
  ...extra,
});

it("keeps one Stage header per page with its settings", () => {
  const sections = cleanPageSections([
    { id: "a", placement: "stage", stage: menuProps },
    { id: "b", placement: "stage", stage: { button: { label: "Two" } } },
  ]);
  expect(sections.map((s) => s.placement)).toEqual(["stage", "section"]);
  expect(sections[0]?.stage).toEqual(menuProps);
  expect(sections[1]?.stage).toBeUndefined();
});

it("turns a Framer Stage Menu layer into the page's Stage header", () => {
  const layer = {
    ...createConceptElement("framer"),
    framer: {
      name: "StageMenu",
      props: menuProps,
      scope: "page" as const,
      url: "https://framer.com/m/StageMenu-CrlsA4.js@x",
    },
  };
  const page = blank({
    boxes: { [layer.id]: { height: 600, width: 900, x: 0, y: 0 } },
    concept: { ...createConcept(), elements: [layer] },
  });
  const next = asStageHeader(page, layer.id, layer.framer);
  expect(next?.concept.elements).toEqual([]);
  expect(next?.boxes).toEqual({});
  expect(next?.sections?.map((s) => [s.placement, s.stage])).toEqual([
    ["stage", menuProps],
  ]);
});

it("runs the app's own Stage Menu over the published page", async () => {
  const page = {
    ...blank({
      sections: cleanPageSections([
        { id: "a", placement: "stage", stage: menuProps },
      ]),
    }),
    route: { description: "", home: true, slug: "home", title: "Home" },
  };
  const html = await renderSitePage(page, {
    pageHref: () => "#",
    siteName: "Site",
  });
  // The page runs in its own frame, with the module it hosts.
  const inner = new DOMParser()
    .parseFromString(html, "text/html")
    .querySelector("iframe")
    ?.getAttribute("srcdoc");
  const mount = new DOMParser()
    .parseFromString(inner ?? "", "text/html")
    .querySelector<HTMLElement>(".framer-page-mount");
  const module = JSON.parse(mount?.dataset.framerModule ?? "{}");
  expect(module.url).toContain(STAGE_MODULE_PATH);
  expect(module.stageMenu).toBe(true);
  expect(module.props).toEqual(menuProps);
});

it("lets the published hero's words be selected, under a running Stage header", async () => {
  const page = {
    ...blank({
      sections: cleanPageSections([
        { heading: "Hero words", id: "h", placement: "hero" },
        { heading: "Work", id: "w", placement: "section" },
        { id: "a", placement: "stage", stage: menuProps },
      ]),
    }),
    route: { description: "", home: true, slug: "home", title: "Home" },
  };
  const html = await renderSitePage(page, {
    pageHref: () => "#",
    siteName: "Site",
  });
  const inner = new DOMParser()
    .parseFromString(html, "text/html")
    .querySelector("iframe")
    ?.getAttribute("srcdoc");
  // The page's own frame, opened here so it can be looked into.
  const frame = document.createElement("iframe");
  frame.style.cssText = "width:1200px;height:800px;border:0";
  document.body.append(frame);
  await new Promise((done) => {
    frame.addEventListener("load", done, { once: true });
    frame.srcdoc = inner ?? "";
  });
  const doc = frame.contentDocument as Document;
  const heading = doc.querySelector("#hero h1, .site-section--hero h1");
  const box = heading?.getBoundingClientRect();
  const hit = box && doc.elementFromPoint(box.x + 10, box.y + box.height / 2);
  frame.remove();
  expect(hit).toBe(heading);
  // The Stage header's mount sits beside the page's layouts, not in one.
  expect(inner).toContain(
    'root.closest(".site-layout") ?? document.documentElement'
  );
});
