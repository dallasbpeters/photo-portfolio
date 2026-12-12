import { expect, it } from "vitest";
import { fillCss, type SectionFill } from "../../config/pageSectionStyle.js";
import { cleanPageSections } from "../../config/pageSections.js";
import { fontSheet } from "../../config/sectionFont.js";

it("persists editable section copy, typography and a shader together", () => {
  const shader = {
    id: "stock-Grain",
    layers: [{ id: "grain", name: "Grain", props: {} }],
    name: "Grain",
  };
  const section = {
    anchor: "Mission",
    body: "First paragraph.\n\nSecond paragraph.",
    headingFont: {
      fontFamily: "DM Sans",
      fontSize: 36,
      fontStylesheet: fontSheet("g:DM Sans"),
    },
    id: "first",
    placement: "hero",
    shader,
  };
  const clean = cleanPageSections([
    section,
    {
      anchor: "mission",
      href: "javascript:bad()",
      id: "second",
      placement: "hero",
    },
  ]);
  expect(clean[0]).toMatchObject({ ...section, anchor: "mission" });
  expect(clean[1]).toMatchObject({
    anchor: "mission-2",
    href: "",
    placement: "section",
  });
  expect(cleanPageSections(JSON.parse(JSON.stringify(clean)))).toEqual(clean);
});

it("keeps a section's fill, background image and layout, and drops bad ones", () => {
  const [section] = cleanPageSections([
    {
      fill: {
        angle: 90,
        colors: ["#ff0000", "oklch(70% 0.1 200)", "bad"],
        kind: "linear",
      },
      heading: "Hi",
      id: "a",
      image: {
        fit: "contain",
        opacity: 50,
        position: "top",
        url: "https://x.test/a.png",
      },
      layout: {
        align: "center",
        headingSize: "small",
        maxWidth: 40,
        minHeight: 20,
        padding: "compact",
        valign: "top",
      },
      placement: "hero",
    },
  ]);
  expect(section?.fill).toEqual({
    angle: 90,
    colors: ["#ff0000", "oklch(70% 0.1 200)"],
    kind: "linear",
  });
  expect(fillCss(section?.fill as SectionFill)).toBe(
    "linear-gradient(90deg, #ff0000, oklch(70% 0.1 200))"
  );
  expect(section?.image?.fit).toBe("contain");
  expect(section?.layout?.headingSize).toBe("small");
  const [bad] = cleanPageSections([
    {
      fill: { colors: ["url(x)"], kind: "color" },
      id: "b",
      image: { url: "javascript:alert(1)" },
      layout: { headingSize: "giant" },
    },
  ]);
  expect(bad?.fill).toBeUndefined();
  expect(bad?.image).toBeUndefined();
  expect(bad?.layout?.headingSize).toBe("large");
});

it("keeps a section's slot with any components, laid out its own way", () => {
  const [section, stage] = cleanPageSections([
    {
      anchor: "work",
      id: "work",
      placement: "section",
      slot: {
        elements: [
          {
            id: "card",
            kind: "card",
            slots: { body: { elements: [{ id: "b", kind: "button" }] } },
          },
        ],
        gap: 24,
        layout: "grid",
      },
    },
    { anchor: "menu", id: "menu", placement: "stage", slot: { elements: [] } },
  ]);
  expect(section?.slot?.layout).toBe("grid");
  expect(section?.slot?.gap).toBe(24);
  // A card in the slot is a top-level element: it keeps its own slots.
  expect(section?.slot?.elements[0]?.slots?.body?.elements[0]?.kind).toBe(
    "button"
  );
  expect(stage?.slot).toBeUndefined();
});

it("keeps a section's full width, pixel widths and exact padding", () => {
  const layout = (patch: Record<string, unknown>) =>
    cleanPageSections([
      { id: "a1", layout: { maxWidth: 64, ...patch }, placement: "section" },
    ])[0]?.layout;
  // 0 is the page's whole width; a width keeps to the pixel (1140px).
  expect(layout({ maxWidth: 0 })?.maxWidth).toBe(0);
  expect(layout({ maxWidth: 1140 / 16 })?.maxWidth).toBe(71.25);
  expect(layout({ maxWidth: 9999 })?.maxWidth).toBe(250);
  // No padding set: the named padding's. One set: kept, in bounds.
  expect(layout({})?.paddingX).toBeUndefined();
  expect(layout({ paddingX: 24, paddingY: 0 })).toMatchObject({
    paddingX: 24,
    paddingY: 0,
  });
});
