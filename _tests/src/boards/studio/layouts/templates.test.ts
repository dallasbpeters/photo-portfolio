import { beforeAll, expect, it } from "vitest";
import type { BrandComponent } from "../../../../../src/boards/components/model";
import { fontReady } from "../../../../../src/boards/studio/generators/vectorType";
import {
  type Op,
  recording,
} from "../../../../../src/boards/studio/layouts/tape";
import {
  setTemplates,
  templatesTool,
} from "../../../../../src/boards/studio/layouts/templates";
import {
  DEFAULT_PALETTE,
  defaultsOf,
} from "../../../../../src/boards/studio/tools";

/** A template made on a 1080 × 1350 frame: a ground, a headline, a photo. */
const template = {
  height: 1350,
  id: "11111111-2222-4333-8444-555555555555",
  kitId: "kit",
  layers: [
    {
      body: null,
      config: {
        fill: "#0b2a1f",
        stroke: "#000000",
        strokeWidth: 0,
        tool: "rect",
      },
      fontSize: null,
      height: 1350,
      imageUrl: null,
      kind: "drawing",
      lid: "ground",
      rotation: 0,
      textStyle: null,
      thumbUrl: null,
      width: 1080,
      x: 0,
      y: 0,
    },
    {
      body: null,
      config: { templateRole: "photo" },
      fontSize: null,
      height: 600,
      imageUrl: "https://example.com/field.jpg",
      kind: "photo",
      lid: "photo",
      rotation: 0,
      textStyle: null,
      thumbUrl: null,
      width: 980,
      x: 50,
      y: 50,
    },
    {
      body: "Join the Green Revolution",
      config: { templateRole: "headline" },
      fontSize: 96,
      height: 300,
      imageUrl: null,
      kind: "text",
      lid: "head",
      rotation: 0,
      textStyle: { color: "#f6efe4", family: "DM Sans", weight: 700 },
      thumbUrl: null,
      width: 900,
      x: 90,
      y: 800,
    },
  ],
  name: "Green card",
  placement: { canvas: 1, template: 1 },
  props: [],
  updatedAt: "2026-11-27T00:00:00Z",
  width: 1080,
} as unknown as BrandComponent;

beforeAll(async () => {
  await fontReady("DM Sans", 700);
  await fontReady("DM Sans", 400);
});

it("lists a brand's templates in My Templates, and only its templates", () => {
  setTemplates([
    template,
    { ...template, id: "other", name: "Not a template", placement: {} },
  ]);
  const pick = templatesTool.params.find((p) => p.key === "layout");
  expect(pick && "options" in pick ? pick.options : []).toEqual([
    { label: "Green card", value: `template-${template.id}` },
  ]);
});

it("draws a template at another size with the Studio's words and photo", () => {
  setTemplates([template]);
  const ops: Op[] = recording(() =>
    templatesTool.render(
      {
        ...defaultsOf(templatesTool.params),
        headline: "Research moves fast",
        layout: `template-${template.id}`,
      },
      { height: 1080, image: null, palette: DEFAULT_PALETTE, width: 1080 }
    )
  );
  const head = ops.find(
    (o): o is Extract<Op, { kind: "text" }> => o.kind === "text"
  );
  expect(head?.text).toBe("Research moves fast");
  expect(head?.fill).toBe("#f6efe4");
  // Placed in proportion: 800 of 1350 down is 640 of 1080.
  expect(head?.y).toBeCloseTo(640, 0);
  // The Studio's own ground first, then the template's.
  const [, ground] = ops.filter((o) => o.kind === "rect");
  expect(ground).toMatchObject({ fill: "#0b2a1f", h: 1080, w: 1080 });
  expect(ops.some((o) => o.kind === "photo")).toBe(true);
});

it("says how to make one when the brand has none", () => {
  setTemplates([]);
  const pick = templatesTool.params.find((p) => p.key === "layout");
  expect(pick && "options" in pick ? pick.options[0]?.label : "").toBe(
    "No templates yet"
  );
});
