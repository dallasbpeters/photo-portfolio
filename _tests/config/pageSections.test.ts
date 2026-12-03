import { expect, it } from "vitest";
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
