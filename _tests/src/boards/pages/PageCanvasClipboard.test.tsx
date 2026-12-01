import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import { onHistoryRequest } from "../../../../src/boards/hooks/historyRequest";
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

const text = (label: string) => ({
  ...createConceptElement("text"),
  text: label,
});
const one = text("One");
const two = text("Two");
const design: PageDesign = {
  boxes: {
    [one.id]: { height: 100, width: 200, x: 40, y: 40 },
    [two.id]: { height: 100, width: 200, x: 400, y: 200 },
  },
  concept: { ...createConcept(), elements: [one, two] },
  height: 600,
  kitId: kit.id,
  version: 1,
  width: 1000,
};
const other = text("Other");
const otherPage: PageDesign = {
  ...design,
  boxes: { [other.id]: { height: 80, width: 120, x: 0, y: 0 } },
  concept: { ...createConcept(), elements: [other] },
};

const select = (name: string) =>
  act(() => page.getByRole("button", { exact: true, name }).click());
const texts = () => latest?.concept.elements.map((el) => el.text);

it("copies, pastes and cuts layers, and pastes onto another page where they were", async () => {
  await mount(design);
  await select("Move Two");
  await userEvent.keyboard("{Meta>}c{/Meta}");
  await userEvent.keyboard("{Meta>}v{/Meta}");
  expect(texts()).toEqual(["One", "Two", "Two"]);
  const first = latest?.concept.elements[2]?.id ?? "";
  expect(first).not.toBe(two.id);
  expect(latest?.boxes[first]).toMatchObject({ x: 416, y: 216 });
  // Each paste steps on from the last.
  await userEvent.keyboard("{Meta>}v{/Meta}");
  const second = latest?.concept.elements[3]?.id ?? "";
  expect(latest?.boxes[second]).toMatchObject({ x: 432, y: 232 });
  // Cut takes the selection off the page and keeps it to paste.
  await select("Move One");
  await userEvent.keyboard("{Meta>}x{/Meta}");
  expect(texts()).toEqual(["Two", "Two", "Two"]);
  await cleanup();

  await mount(otherPage);
  await act(() => host.querySelector<HTMLElement>(".page-builder")?.focus());
  await userEvent.keyboard("{Meta>}v{/Meta}");
  expect(texts()).toEqual(["Other", "One"]);
  const pasted = latest?.concept.elements[1]?.id ?? "";
  expect(latest?.boxes[pasted]).toMatchObject({
    height: 100,
    width: 200,
    x: 40,
    y: 40,
  });
});

it("sends ⌘Z and ⌘⇧Z to the board's history", async () => {
  const steps: boolean[] = [];
  const stop = onHistoryRequest((redo) => steps.push(redo));
  await mount(design);
  await select("Move Two");
  await userEvent.keyboard("{Meta>}z{/Meta}");
  await userEvent.keyboard("{Meta>}{Shift>}z{/Shift}{/Meta}");
  stop();
  expect(steps).toEqual([false, true]);
});
