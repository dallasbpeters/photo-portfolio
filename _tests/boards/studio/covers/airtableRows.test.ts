import { expect, it } from "vitest";
import {
  inBrandOrder,
  rowColors,
  sceneOf,
} from "../../../../boards/studio/covers/airtableRows";
import type { AirtableContent } from "../../../../config/airtable";

const NAMES = [
  "Title",
  "Brand",
  "Idea",
  "Scene",
  "Main Color",
  "Second Color",
  "Accent Color",
  "Ground Color",
];

const row = (id: string, cells: string[]) => ({
  id,
  values: Object.fromEntries(
    cells.map((text, i) => [`f${i}`, { kind: "text" as const, text }])
  ),
});

const CONTENT: AirtableContent = {
  fields: NAMES.map((name, i) => ({
    id: `f${i}`,
    name,
    type: "singleLineText",
  })),
  primaryFieldId: "f0",
  records: [
    row("r1", ["Checklist", "viaskai", "Five items", "A strip of paper"]),
    row("r2", [
      "Manuscript",
      "Pretext",
      "Cells become lines",
      "A table and a page",
      "Primary",
      "Green",
      "#e3c51f",
      "Chartreuse",
    ]),
  ],
};

const color = (name: string, value: string) => ({ name, value });

it("reads a whole cover from a row with a scene", () => {
  const [, second] = CONTENT.records;
  expect(second && sceneOf(CONTENT, second)).toMatchObject({
    brand: "Pretext",
    colors: { ground: "Chartreuse", main: "Primary" },
    idea: "Cells become lines",
    scene: "A table and a page",
  });
  expect(sceneOf(CONTENT, row("r3", ["Only a title"]))).toBeNull();
});

it("puts the brand's own rows first, however its name is written", () => {
  const ids = (brand: string) =>
    inBrandOrder(CONTENT, brand).map(({ id }) => id);
  expect(ids("Pretex[t]")).toEqual(["r2", "r1"]);
  expect(ids("viaskai")).toEqual(["r1", "r2"]);
  expect(ids("Someone else")).toEqual(["r1", "r2"]);
});

it("finds colors by name, in the brand first and then beside it", () => {
  const own = [color("Primary", "#0d23bd"), color("Success", "#006733")];
  const beside = [color("Primary", "#0b41e0"), color("Green", "#006733")];
  const names = {
    accent: "#e3c51f",
    ground: "Chartreuse",
    main: "primary",
    second: "Green",
  };
  expect(rowColors(names, [own, beside])).toEqual({
    colors: { accent: "#e3c51f", main: "#0d23bd", second: "#006733" },
    missing: ["Chartreuse"],
  });
});
