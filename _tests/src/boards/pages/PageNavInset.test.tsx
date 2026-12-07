import "../../../../src/index.css";
import { expect, it } from "vitest";
import { page } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import { dockedNavIds } from "../../../../config/pageNavInset.js";
import { cleanPageSections } from "../../../../config/pageSections.js";
import {
  cleanup,
  host,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

/** Sections make room for a side nav docked on the page's left. */

const nav = { ...createConceptElement("panel"), text: "" };
const sections = cleanPageSections([
  { heading: "Hero words", id: "h", placement: "hero" },
  { heading: "On your desk", id: "s", placement: "section" },
]);
const design = (x: number, width: number): PageDesign => ({
  boxes: { [nav.id]: { height: 600, width, x, y: 0 } },
  concept: { ...createConcept(), elements: [nav] },
  height: 900,
  kitId: null,
  sections,
  version: 1,
  width: 1440,
});
const gridded: PageDesign = {
  ...design(0, 360),
  grid: {
    cells: { [nav.id]: { column: 1, columnSpan: 1, row: 1, rowSpan: 1 } },
    columns: "panel 1fr",
    enabled: true,
    gap: 0,
    rows: "auto",
  },
};

it("finds a docked nav, placed freely or in a grid's first column", () => {
  expect(dockedNavIds(design(0, 360))).toEqual([nav.id]);
  expect(dockedNavIds(design(300, 360))).toEqual([]);
  expect(dockedNavIds(design(0, 900))).toEqual([]);
  // A phone-wide page keeps it beside the sections; narrower has no room.
  expect(dockedNavIds({ ...design(0, 100), width: 390 })).toEqual([nav.id]);
  expect(dockedNavIds({ ...design(0, 100), width: 300 })).toEqual([]);
  expect(dockedNavIds(gridded)).toEqual([nav.id]);
  const spanning = {
    ...gridded,
    grid: {
      ...(gridded.grid as NonNullable<PageDesign["grid"]>),
      cells: { [nav.id]: { column: 1, columnSpan: 2, row: 1, rowSpan: 1 } },
    },
  };
  expect(dockedNavIds(spanning)).toEqual([]);
});

const clearsTheNav = async (laid: PageDesign) => {
  await page.viewport(1600, 1000);
  await mount(laid);
  const layer = host.querySelector<HTMLElement>(
    `[data-page-layer="${nav.id}"]`
  );
  const navRight = layer?.getBoundingClientRect().right ?? 0;
  expect(navRight).toBeGreaterThan(0);
  await expect
    .poll(() =>
      Math.round(
        host.querySelector(".site-section--section")?.getBoundingClientRect()
          .left ?? 0
      )
    )
    .toBeGreaterThanOrEqual(Math.round(navRight) - 1);
  const hero = host.querySelector(".site-section--hero");
  expect(
    Math.round(hero?.getBoundingClientRect().left ?? 0)
  ).toBeGreaterThanOrEqual(Math.round(navRight) - 1);
  await cleanup();
};

it("starts every section right of a freely placed nav", async () => {
  await clearsTheNav(design(0, 360));
});

it("starts every section right of a nav in a layout grid", async () => {
  await clearsTheNav(gridded);
});

it("starts a hero with its own layout right of the nav too", async () => {
  // A laid-out hero fills the canvas (data-laid-out); it still clears the nav.
  await clearsTheNav({
    ...gridded,
    sections: cleanPageSections([
      {
        heading: "Hero words",
        id: "h",
        layout: { padding: "spacious" },
        placement: "hero",
      },
      { heading: "On your desk", id: "s", placement: "section" },
    ]),
  });
});

it("starts the sections at the top of a nav-only canvas, beside the nav", async () => {
  await page.viewport(1600, 1000);
  await mount(gridded);
  const sheet = host.querySelector(".page-design__sheet");
  const layer = host.querySelector(`[data-page-layer="${nav.id}"]`);
  await expect
    .poll(() =>
      Math.round(
        host.querySelector(".site-section--section")?.getBoundingClientRect()
          .top ?? -1
      )
    )
    .toBe(Math.round(sheet?.getBoundingClientRect().top ?? 0));
  const first = host.querySelector(".site-section--section");
  expect(first?.getBoundingClientRect().left).toBeGreaterThanOrEqual(
    (layer?.getBoundingClientRect().right ?? 0) - 1
  );
  // The section under the canvas still takes a click.
  const box = first?.getBoundingClientRect();
  const hit = document.elementFromPoint(
    (box?.left ?? 0) + 40,
    (box?.top ?? 0) + 40
  );
  expect(first?.contains(hit)).toBe(true);
  await cleanup();
});

it("starts the builder's sections under a top bar beside the nav", async () => {
  await page.viewport(1600, 1000);
  const bar = { ...createConceptElement("navbar"), text: "Crumbs" };
  await mount({
    ...gridded,
    concept: { ...gridded.concept, elements: [nav, bar] },
  });
  const drawn = host.querySelector(
    `[data-page-layer="${bar.id}"] .concept-navbar`
  );
  await expect
    .poll(() =>
      Math.round(
        host.querySelector(".site-section--section")?.getBoundingClientRect()
          .top ?? 0
      )
    )
    .toBeGreaterThanOrEqual(
      Math.round(drawn?.getBoundingClientRect().bottom ?? 1) - 1
    );
  // The bar takes its own height: a click on a section reaches the section.
  const first = host.querySelector(".site-section--section");
  first?.scrollIntoView();
  const box = first?.getBoundingClientRect();
  const hit = document.elementFromPoint(
    (box?.left ?? 0) + (box?.width ?? 0) / 2,
    (box?.top ?? 0) + (box?.height ?? 0) / 2
  );
  expect(first?.contains(hit)).toBe(true);
  await cleanup();
});
