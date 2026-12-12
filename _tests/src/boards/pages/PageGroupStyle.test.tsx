import "../../../../src/index.css";
import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import { lookOf } from "../../../../config/conceptStyle.js";
import {
  cleanup,
  host,
  kit,
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

// The kit has a layout group style that lets a copy change only its gap.
const groupKit = {
  ...kit,
  resolvedDoc: {
    ...kit.resolvedDoc,
    componentStyles: [
      ...kit.resolvedDoc.componentStyles,
      {
        id: "row",
        kind: "group" as const,
        look: lookOf(createConceptElement("group")),
        name: "Row",
        overridableProps: ["gap" as const],
      },
    ],
  },
};

vi.mock("../../../../src/boards/brand/ActiveBrand", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../../../src/boards/brand/ActiveBrand")
  >()),
  useActiveBrand: () => ({ kit: groupKit, kits: [groupKit] }),
}));

afterEach(async () => {
  await cleanup();
});

it("gives a layout group every style setting, even when it follows a kit style", async () => {
  const text = { ...createConceptElement("text"), text: "Hi" };
  const group = {
    ...createConceptElement("group"),
    group: { elements: [text], layout: "column" as const },
    styleId: "row",
  };
  await mount({
    boxes: { [group.id]: { height: 200, width: 300, x: 20, y: 20 } },
    concept: { ...createConcept(), elements: [group] },
    height: 400,
    kitId: groupKit.id,
    version: 1,
    width: 600,
  });
  const layers = [...host.querySelectorAll("button")].find((b) =>
    b.textContent?.startsWith("Layers")
  );
  await act(() => layers?.click());
  const row = host.querySelector<HTMLElement>(`[data-layer-id="${group.id}"]`);
  await act(() => row?.click());
  // The Style panel a group always has, whatever it follows: its layout,
  // spacing, fill, corners, border and shadow, each once.
  const style = host.querySelector(".style-panel");
  const titles = [...(style?.querySelectorAll("summary") ?? [])].map((t) =>
    t.textContent?.trim()
  );
  expect(titles).toEqual(
    expect.arrayContaining([
      "Layout",
      "Spacing",
      "Fill",
      "Corners & border",
      "Effects",
    ])
  );
  // It keeps the panel's side room, as every group of fields does.
  expect(
    Number.parseFloat(getComputedStyle(style as Element).paddingLeft)
  ).toBeGreaterThan(8);
  // A border may be one side only: a rule under a header, say.
  for (const side of ["top", "right", "bottom", "left"]) {
    expect(
      style?.querySelector(`input[aria-label="Border ${side}"]`)
    ).toBeTruthy();
  }
  // No second, older set of the same fields, and no empty Box heading.
  const older = [...host.querySelectorAll(".review-concepts__group-name")].map(
    (h) => h.textContent
  );
  expect(older).not.toContain("Box");
  expect(older).not.toContain("Border");

  // A change made here is the group's own: kept over the kit style.
  const radius = style?.querySelector<HTMLInputElement>(
    'input[aria-label="Radius"]'
  );
  if (!radius) {
    throw new Error("no radius field");
  }
  act(() => {
    const set = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set;
    set?.call(radius, "18");
    radius.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const saved = latest?.concept.elements[0];
  expect(saved?.radius).toBe(18);
  expect(saved?.overrides).toContain("radius");
});
