import "../../../../src/index.css";
import { afterEach, expect, it } from "vitest";
import { page } from "vitest/browser";
import { createConcept } from "../../../../config/conceptDefaults.js";
import { cleanPageSections } from "../../../../config/pageSections.js";
import {
  cleanup,
  host,
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";
import { ELEMENT_KINDS } from "../../../../src/components/admin/ConceptControls";

afterEach(async () => {
  await cleanup();
});

const LAYOUT_SLOTS = ["header", "body", "footer"] as const;
const WAIT_FOR_MENU_MS = 800;

const withPanel = (panel: Record<string, unknown>) => ({
  boxes: {},
  concept: { ...createConcept(), elements: [] },
  height: 600,
  kitId: null,
  sections: cleanPageSections([
    {
      anchor: "work",
      heading: "Work",
      id: "work",
      placement: "section",
      slot: { elements: [{ id: "p", kind: "panel", ...panel }] },
    },
  ]),
  version: 1 as const,
  width: 900,
});

const drawn = () =>
  host.querySelector("#work .site-section__slot")?.textContent ?? "";

it("draws what a panel's slots hold, in a section", async () => {
  await mount(
    withPanel({
      slots: Object.fromEntries(
        LAYOUT_SLOTS.map((name) => [
          name,
          { elements: [{ id: name, kind: "text", text: `${name} words` }] },
        ])
      ),
      text: "Panel title",
    })
  );
  for (const name of LAYOUT_SLOTS) {
    expect(drawn()).toContain(`${name} words`);
  }
});

it("adds a component to each of a panel's slots from the builder", async () => {
  await mount(withPanel({ text: "Panel title" }));
  // Slot items start folded: open the panel to see its slots.
  document
    .querySelector<HTMLButtonElement>(
      'section.review-concepts__element[aria-label="panel"] button[aria-expanded="false"]'
    )
    ?.click();
  for (const name of LAYOUT_SLOTS) {
    // biome-ignore lint/performance/noAwaitInLoops: one menu at a time, as a person picks
    await page.getByRole("combobox", { name: `Add to in the ${name}` }).click();
    await page
      .getByRole("option", { exact: true, name: "Button" })
      .last()
      .click();
    // The last menu closes before the next opens.
    await new Promise((done) => setTimeout(done, WAIT_FOR_MENU_MS));
  }
  const panel = latest?.sections?.[0]?.slot?.elements[0];
  for (const name of LAYOUT_SLOTS) {
    expect(panel?.slots?.[name]?.elements[0]?.kind).toBe("button");
    expect(
      host.querySelector(`#work [data-slot="${name}"] button`)
    ).not.toBeNull();
  }
});

it("lists each kind of component once in the add menu", () => {
  const kinds = ELEMENT_KINDS.map((option) => option.value);
  expect(new Set(kinds).size).toBe(kinds.length);
});
