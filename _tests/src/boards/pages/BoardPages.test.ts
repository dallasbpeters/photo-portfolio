import { expect, it } from "vitest";
import { createConcept } from "../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import {
  boardPagesOf,
  pageLabel,
} from "../../../../src/boards/pages/BoardPages";
import type { BoardItem } from "../../../../src/types";

const page = (extra: Partial<PageDesign> = {}): PageDesign => ({
  boxes: {},
  concept: { ...createConcept(), elements: [] },
  height: 600,
  kitId: null,
  version: 1,
  width: 1000,
  ...extra,
});
const frame = (id: string, body: string, design: PageDesign) =>
  ({
    body,
    config: { pageDesign: design },
    height: 1,
    id,
    kind: "frame",
    width: 1,
    x: 0,
    y: 0,
    z: 0,
  }) as unknown as BoardItem;

it("lists every page frame on the canvas, website pages first", () => {
  const pages = boardPagesOf([
    frame("a", "About Us", page()),
    frame(
      "h",
      "Home",
      page({ route: { description: "", home: true, slug: "home", title: "" } })
    ),
    // A site component is a part of pages, not a page to link to.
    frame("c", "Card", page({ component: { name: "Card" } })),
    frame(
      "p",
      "Pricing",
      page({
        route: { description: "", home: false, slug: "pricing", title: "" },
      })
    ),
  ]);
  expect(pages.map((p) => p.slug)).toEqual(["home", "pricing", "about-us"]);
  expect(pages.map(pageLabel)).toEqual([
    "Home (home)",
    "Pricing",
    "About Us (not on the site yet)",
  ]);
});
