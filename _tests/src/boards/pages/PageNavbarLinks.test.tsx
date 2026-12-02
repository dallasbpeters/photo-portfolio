import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import {
  cleanPageDesign,
  type PageDesign,
} from "../../../../config/pageDesign.js";
import {
  cleanup,
  host,
  kit,
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

vi.mock("../../../../src/boards/brand/ActiveBrand", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../../../src/boards/brand/ActiveBrand")
  >()),
  useActiveBrand: () => ({ kit, kits: [kit] }),
}));

afterEach(cleanup);

const link = (id: string, text: string) => ({
  ...createConceptElement("text"),
  id,
  text,
});
const base = createConceptElement("group");
const nav = {
  ...base,
  group: {
    ...base.group,
    elements: [
      link("home", "Home"),
      link("work", "Work"),
      link("contact", "Contact"),
    ],
    gap: 24,
    layout: "row" as const,
  },
  id: "nav",
  text: "Nav",
};
const section = { ...link("section", "Contact section") };
const design: PageDesign = {
  boxes: {
    nav: { height: 60, width: 480, x: 24, y: 24 },
    section: { height: 80, width: 480, x: 24, y: 300 },
  },
  concept: { ...createConcept(), elements: [nav, section] },
  height: 600,
  kitId: kit.id,
  version: 1,
  width: 960,
};

/** Double-clicks the nav where one of its links is drawn. */
const drillInto = async (id: string) => {
  const target = host.querySelector(`[data-concept-id="${id}"] > *`);
  const rect = target?.getBoundingClientRect();
  const button = host.querySelector<HTMLElement>('[aria-label="Move Nav"]');
  if (!(rect && button)) {
    throw new Error("nav not drawn");
  }
  await act(() => {
    button.dispatchEvent(
      new MouseEvent("dblclick", {
        bubbles: true,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
      })
    );
  });
};

const pick = async (
  within: ReturnType<typeof page.getByRole>,
  select: string,
  option: string
) => {
  await within.getByRole("combobox", { exact: true, name: select }).click();
  await page.getByRole("option", { exact: true, name: option }).click();
};

it("picks one link inside a navbar group and gives it hover and click", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await drillInto("work");
  // The link itself is selected, not the nav.
  await expect
    .element(page.getByText("Work", { exact: true }).first())
    .toBeVisible();
  const inspector = page.getByRole("complementary", { name: "Properties" });
  await expect
    .element(inspector.getByRole("button", { name: "hover text" }))
    .toBeVisible();

  // On click, scroll to the section.
  await act(() =>
    inspector.getByRole("button", { name: "Add interaction" }).click()
  );
  await pick(inspector, "Do", "Scroll to");
  await pick(inspector, "Layer", "Contact section");
  expect(cleanPageDesign(latest)?.interactions?.rules).toEqual([
    expect.objectContaining({
      action: "scrollTo",
      on: "click",
      source: "work",
      target: "section",
    }),
  ]);

  // Its siblings are picked the same way, each on its own.
  await drillInto("contact");
  await expect
    .element(inspector.getByRole("button", { name: "Add interaction" }))
    .toBeVisible();
  expect(host.querySelector(".page-builder__selected")?.textContent).toContain(
    "Contact"
  );
});
