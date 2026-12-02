import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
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

vi.mock("../../../../src/boards/brand/ActiveBrand", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../../../src/boards/brand/ActiveBrand")
  >()),
  useActiveBrand: () => ({ kit, kits: [kit] }),
}));

afterEach(cleanup);

const heading = { ...createConceptElement("text"), text: "Old heading" };
const button = { ...createConceptElement("button"), text: "Book a call" };
const nested = { ...createConceptElement("text"), text: "Inside" };
const group = {
  ...createConceptElement("group"),
  group: { elements: [nested] },
};
const design: PageDesign = {
  boxes: {
    [heading.id]: { height: 120, width: 500, x: 40, y: 40 },
    [button.id]: { height: 48, width: 200, x: 40, y: 200 },
    [group.id]: { height: 200, width: 400, x: 40, y: 300 },
  },
  concept: { ...createConcept(), elements: [heading, button, group] },
  height: 600,
  kitId: kit.id,
  version: 1,
  width: 1000,
};

const move = (id: string) =>
  host.querySelector<HTMLElement>(`[data-move-id="${id}"]`);
const field = () => host.querySelector<HTMLElement>(".page-builder__text-edit");
const textOf = (id: string) =>
  latest?.concept.elements
    .flatMap((el) => [el, ...(el.group?.elements ?? [])])
    .find((el) => el.id === id)?.text;

it("types a heading's words in place on a double click", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  const below = () =>
    host
      .querySelector(`.page-design__sheet [data-page-layer="${group.id}"]`)
      ?.getBoundingClientRect().top;
  const before = below();
  const target = move(heading.id);
  expect(target).not.toBeNull();
  await userEvent.dblClick(target as HTMLElement);
  expect(document.activeElement).toBe(field());
  // Nothing else on the page moves while typing.
  expect(below()).toBe(before);
  // The copy wraps at the layer's width, as the drawn words do.
  expect(field()?.style.width).not.toBe("");
  // The drawn words hide under the editable copy, in the same type.
  const drawn = host.querySelector<HTMLElement>(
    `.page-design__sheet [data-page-layer="${heading.id}"] div`
  );
  expect(field()?.style.fontSize).not.toBe("");
  await userEvent.keyboard("New heading{Shift>}{Enter}{/Shift}second line");
  // Delete and arrows type, rather than removing or nudging the layer.
  await userEvent.keyboard("{Backspace}e");
  expect(latest).toBeNull();
  await userEvent.keyboard("{Escape}");
  expect(textOf(heading.id)).toBe("New heading\nsecond line");
  expect(field()).toBeNull();
  // Escape only finished typing; the layer is still picked.
  expect(host.querySelector(".page-builder__selection")).not.toBeNull();
  expect(drawn?.style.visibility).toBe("");
});

it("finishes a button's one line on Enter, and keeps it unchanged if untouched", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  const target = move(button.id) as HTMLElement;
  expect(target).not.toBeNull();
  await userEvent.dblClick(target);
  await userEvent.keyboard("Talk to us{Enter}");
  expect(textOf(button.id)).toBe("Talk to us");
  expect(field()).toBeNull();

  const changes = latest;
  await userEvent.dblClick(target);
  await act(() => field()?.blur());
  expect(latest).toBe(changes);
});

it("picks a nested layer on a double click, then types it on the next", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  const words = host.querySelector(
    `.page-design__sheet [data-concept-id="${nested.id}"] > *`
  );
  const at = words?.getBoundingClientRect();
  const doubleClick = () =>
    act(() =>
      move(group.id)?.dispatchEvent(
        new MouseEvent("dblclick", {
          bubbles: true,
          clientX: (at?.left ?? 0) + 4,
          clientY: (at?.top ?? 0) + 4,
        })
      )
    );
  await doubleClick();
  expect(field()).toBeNull();
  await doubleClick();
  expect(document.activeElement).toBe(field());
  await userEvent.keyboard("Within{Meta>}{Enter}{/Meta}");
  expect(textOf(nested.id)).toBe("Within");
});

it("keeps what was typed when the click away lands on empty canvas", async () => {
  await page.viewport(1440, 900);
  await mount(design);
  await userEvent.dblClick(move(heading.id) as HTMLElement);
  await userEvent.keyboard("Typed words");
  const blank = host.querySelector<HTMLElement>(
    ".page-builder__marquee-surface"
  );
  expect(blank).not.toBeNull();
  const at = (blank as HTMLElement).getBoundingClientRect();
  await userEvent.click(blank as HTMLElement, {
    position: { x: at.width * 0.75, y: at.height * 0.1 },
  });
  expect(textOf(heading.id)).toBe("Typed words");
  expect(field()).toBeNull();
});
