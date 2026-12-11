import { expect, it } from "vitest";
import { page } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import { cleanPageSections } from "../../../../config/pageSections.js";
import {
  host,
  kit,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

/**
 * A card's own width wins over a row's default card sizing (share the row,
 * at least 24rem): Fixed, a share of the slot, and Fill each come out as set.
 */

const card = (id: string, width: object) => ({
  ...createConceptElement("card"),
  id,
  layoutItem: { width },
  text: `${id}\nbody`,
});

const widthOf = (id: string) =>
  Math.round(
    host
      .querySelector<HTMLElement>(`[data-element-id="${id}"]`)
      ?.getBoundingClientRect().width ?? -1
  );

for (const layout of ["row", "column", "grid"] as const) {
  it(`sizes cards by their own width in a ${layout}`, async () => {
    const [section] = cleanPageSections([
      {
        anchor: "s",
        id: "s",
        placement: "section",
        slot: {
          elements: [
            card("fixed", { mode: "fixed", value: 200 }),
            card("half", { mode: "relative", value: 50 }),
            card("fill", { mode: "fill" }),
          ],
          layout,
          ...(layout === "grid" ? { columnMin: 300 } : {}),
        },
      },
    ]);
    await page.viewport(1440, 900);
    await mount(
      {
        boxes: {},
        concept: { ...createConcept(), elements: [] },
        height: 600,
        kitId: kit.id,
        sections: section ? [section] : [],
        version: 1,
        width: 1000,
      },
      { boardId: "b" }
    );
    await expect.poll(() => widthOf("fixed")).toBe(200);
    const holder = Math.round(
      host
        .querySelector<HTMLElement>('[data-element-id="half"]')
        ?.parentElement?.getBoundingClientRect().width ?? 0
    );
    // A share is of the slot, or of its cell in a grid.
    const cell = layout === "grid" ? widthOf("fill") : holder;
    expect(Math.abs(widthOf("half") - cell / 2)).toBeLessThanOrEqual(1);
    if (layout === "row") {
      // Fill takes what the other two leave.
      expect(widthOf("fill")).toBeLessThan(holder / 2);
      expect(widthOf("fill")).toBeGreaterThan(0);
    } else {
      expect(widthOf("fill")).toBeGreaterThan(widthOf("half"));
    }
  });
}
