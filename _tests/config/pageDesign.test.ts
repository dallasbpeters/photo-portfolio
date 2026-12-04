import { expect, it } from "vitest";
import { parseFrameConfig } from "../../api/_lib/frameConfig.js";
import { createConcept } from "../../config/conceptDefaults.js";
import { applyReviewStyles } from "../../config/conceptStyle.js";
import {
  cleanPageDesign,
  type PageDesign,
  pageAt,
} from "../../config/pageDesign.js";
import { DEFAULT_REVIEW_DOC, sanitizeReviewDoc } from "../../config/review.js";

const page = (): PageDesign => {
  const concept = createConcept();
  const id = concept.elements[0]?.id ?? "text";
  return {
    boxes: { [id]: { height: 120, width: 300, x: 40, y: 60 } },
    concept,
    height: 900,
    kitId: null,
    version: 1,
    width: 1440,
  };
};

it("keeps a live page through board and review validation", () => {
  const design = page();
  const kept = parseFrameConfig({ pageDesign: design });
  expect(kept?.designed).toBe(true);
  expect(kept?.pageDesign).toMatchObject({ boxes: design.boxes, width: 1440 });
  const review = sanitizeReviewDoc({
    ...DEFAULT_REVIEW_DOC,
    screens: [{ id: "page", pageDesign: kept?.pageDesign }],
  });
  expect(review.screens[0]?.pageDesign).toEqual(kept?.pageDesign);
  expect(review.screens[0]?.image).toBeNull();
});

it("bounds malformed positions and ignores boxes for nonexistent components", () => {
  const design = page();
  const id = design.concept.elements[0]?.id ?? "text";
  const clean = cleanPageDesign({
    ...design,
    boxes: {
      [id]: { height: Number.NaN, width: 9000, x: 490, y: -30 },
      missing: { height: 3, width: 3, x: 1, y: 1 },
    },
    width: 500,
  });
  // A layer may hang off the page, as in Framer: the page clips it.
  expect(clean?.boxes[id]).toEqual({
    height: 120,
    width: 9000,
    x: 490,
    y: -30,
  });
  expect(clean?.boxes.missing).toBeUndefined();
  expect(cleanPageDesign({ version: 900 })).toBeNull();
});

it("applies current brand styles while retaining page layout and instance overrides", () => {
  const design = page();
  design.kitId = "kit";
  design.concept.elements = design.concept.elements.map((e) => ({
    ...e,
    fontSize: 32,
    overrides: ["fontSize"],
    styleId: "primary",
  }));
  const doc = {
    ...DEFAULT_REVIEW_DOC,
    screens: [
      {
        id: "page",
        image: null,
        marks: [],
        note: "",
        pageDesign: design,
        pins: [],
        sourceUrl: "",
        title: "",
        viewport: "desktop" as const,
      },
    ],
  };
  const styled = applyReviewStyles(
    doc,
    [
      {
        id: "primary",
        kind: "text",
        look: { color: "#ff0000", fontSize: 50 },
        name: "Primary",
        // An instance keeps its own size only where the kit lets copies
        // change it.
        overridableProps: ["fontSize"],
      },
    ],
    "kit"
  );
  expect(styled.screens[0]?.pageDesign?.boxes).toEqual(design.boxes);
  expect(styled.screens[0]?.pageDesign?.concept.elements[0]).toMatchObject({
    color: "#ff0000",
    fontSize: 32,
    styleId: "primary",
  });
});

it("preserves the placed artwork proportions when inheriting a phone layout", () => {
  const design = page();
  const logo = { ...design.concept.elements[0], kind: "canvas" as const };
  design.concept.elements = [logo];
  design.boxes[logo.id] = { height: 86, width: 350, x: 542, y: 226 };
  const box = pageAt(design, "phone").boxes[logo.id];
  expect(box).toMatchObject({ height: 23, width: 95 });
  design.breakpoints = {
    phone: {
      boxes: { [logo.id]: { ...box, height: 80 } },
      height: null,
      hidden: [],
    },
  };
  expect(pageAt(design, "phone").boxes[logo.id].height).toBe(80);
});

it("lays out tablet and phone with the desktop grid, until a width has its own", () => {
  const design = page();
  const id = design.concept.elements[0]?.id ?? "";
  const cell = { column: 1, columnSpan: 1, row: 31, rowSpan: 1 };
  design.grid = {
    cells: { [id]: cell },
    columns: "1fr",
    enabled: true,
    gap: 0,
    rows: "1fr 100px",
  };
  // A footer placed by the grid stays at the foot on a phone.
  expect(pageAt(design, "phone").grid?.cells[id]).toEqual(cell);
  // The phone's own grid wins, and desktop keeps its own.
  const own = { ...design.grid, cells: { [id]: { ...cell, row: 1 } } };
  const saved = cleanPageDesign({
    ...design,
    breakpoints: { phone: { boxes: {}, grid: own, height: null, hidden: [] } },
  });
  expect(saved && pageAt(saved, "phone").grid?.cells[id]?.row).toBe(1);
  expect(saved?.grid?.cells[id]?.row).toBe(31);
  // A layer placed by hand at that width: that width draws from boxes.
  design.breakpoints = {
    tablet: {
      boxes: { [id]: { height: 50, width: 200, x: 0, y: 0 } },
      height: null,
      hidden: [],
    },
  };
  expect(pageAt(design, "tablet").grid).toBeUndefined();
});
