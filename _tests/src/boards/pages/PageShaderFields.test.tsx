import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import {
  cleanup,
  host,
  kit,
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";
import { SOURCE_SHADERS } from "../../../../src/boards/shaders/shaderConfig";

vi.mock("../../../../src/boards/brand/ActiveBrand", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../../../src/boards/brand/ActiveBrand")
  >()),
  useActiveBrand: () => ({ kit, kits: [kit] }),
}));

afterEach(cleanup);

/** A shader on a page shows its stack and settings in the inspector. */
it("designs a shader on the page from the inspector", async () => {
  await page.viewport(1440, 900);
  const [source, second] = SOURCE_SHADERS;
  const shader = {
    ...createConceptElement("shader"),
    shader: {
      id: "sky",
      layers: [
        { id: "l1", name: source.name, props: {} },
        { id: "l2", name: second.name, props: {} },
      ],
      name: "Sky",
    },
    text: "Sky",
  };
  const design: PageDesign = {
    boxes: { [shader.id]: { height: 240, width: 360, x: 40, y: 40 } },
    concept: { ...createConcept(), elements: [shader] },
    height: 600,
    kitId: kit.id,
    version: 1,
    width: 1000,
  };
  await mount(design);
  await act(() =>
    page.getByRole("button", { exact: true, name: "Move Sky" }).click()
  );
  const section = [
    ...host.querySelectorAll<HTMLElement>(".page-builder__section"),
  ].find((s) => s.querySelector("summary")?.textContent?.includes("Shader"));
  expect(section?.querySelector(".shader-controls")).not.toBeNull();
  expect(section?.textContent).toContain("Add effect");
  // Removing a source takes it off the page's shader.
  const remove = section?.querySelector<HTMLButtonElement>(
    `button[aria-label="Remove ${second.name}"]`
  );

  await act(() => remove?.click());
  expect(
    latest?.concept.elements[0]?.shader?.layers.map((l) => l.name)
  ).toEqual([source.name]);
});
