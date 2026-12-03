import "../../../../src/index.css";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import { siteComponentsOf } from "../../../../config/pageComponents.js";
import {
  type PageDesign,
  pageDesignOf,
} from "../../../../config/pageDesign.js";
import { PageCanvasEditor } from "../../../../src/boards/pages/PageCanvasEditor";
import { kit } from "../../../../src/boards/pages/pageCanvasTestHarness";
import {
  componentFrame,
  syncBoardComponents,
} from "../../../../src/boards/pages/siteComponentBoard";
import { SiteComponentsContext } from "../../../../src/boards/pages/siteComponents";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

vi.mock("../../../../src/boards/brand/ActiveBrand", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../../../src/boards/brand/ActiveBrand")
  >()),
  useActiveBrand: () => ({ kit, kits: [kit] }),
}));

const hello = { ...createConceptElement("text"), text: "Hello" };
const design: PageDesign = {
  boxes: { [hello.id]: { height: 60, width: 300, x: 40, y: 40 } },
  concept: { ...createConcept(), elements: [hello] },
  height: 600,
  kitId: kit.id,
  version: 1,
  width: 1000,
};
const home: BoardItem = {
  ...BLANK_ITEM,
  body: "Home",
  config: { pageDesign: design },
  height: 300,
  id: "home",
  kind: "frame",
  width: 500,
  x: 0,
  y: 0,
  z: 0,
};

let board: BoardItem[] = [];

/** The board's side of the builder, as useFrameDesign wires it. */
function Board() {
  const [items, setItems] = useState([home]);
  const [open, setOpen] = useState("home");
  board = items;
  const frame = items.find((item) => item.id === open) ?? home;
  return (
    <SiteComponentsContext.Provider
      value={{
        components: siteComponentsOf(items),
        create: (pageDesign) => {
          const made = componentFrame(items, frame, pageDesign, BLANK_ITEM);
          setItems((list) => [...list, made]);
          return made.id;
        },
        open: setOpen,
      }}
    >
      <PageCanvasEditor
        frame={frame}
        key={frame.id}
        onChange={(pageDesign) =>
          setItems((list) => {
            const edited = list.map((item) =>
              item.id === frame.id
                ? { ...item, config: { ...item.config, pageDesign } }
                : item
            );
            return pageDesign.component
              ? syncBoardComponents(edited, frame.id)
              : edited;
          })
        }
        onClose={() => undefined}
      />
    </SiteComponentsContext.Provider>
  );
}

const host = document.createElement("div");
let root = createRoot(host);
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  root = createRoot(host);
});

const pageOf = (id: string) =>
  pageDesignOf(board.find((item) => item.id === id)?.config ?? null);

it("makes a component from a layer, overrides it, and follows its edits", async () => {
  await page.viewport(1440, 900);
  document.body.append(host);
  await act(() => root.render(<Board />));
  const layer = page.getByRole("button", { exact: true, name: "Move Hello" });
  await act(() => layer.click());
  await act(() => layer.click({ button: "right" }));
  await act(() =>
    page.getByRole("menuitem", { name: "Create component" }).click()
  );

  const [component] = siteComponentsOf(board);
  expect(component?.info.name).toBe("Component 1");
  const [instance] = pageOf("home")?.concept.elements ?? [];
  expect(instance?.instance?.of).toBe(component?.id);
  expect(instance?.group?.elements.map((e) => e.text)).toEqual(["Hello"]);

  // This instance says something else.
  const field = page.getByLabelText("Hello", { exact: true });
  await userEvent.fill(field, "Hi there");
  await userEvent.keyboard("{Enter}");
  await expect
    .poll(() => pageOf("home")?.concept.elements[0]?.group?.elements[0]?.text)
    .toBe("Hi there");

  // Editing the main component reaches the page; the override stays.
  await act(() =>
    page.getByRole("button", { name: "Edit main component" }).click()
  );
  await expect
    .element(page.getByRole("button", { exact: true, name: "Move Hello" }))
    .toBeVisible();
  const master = pageOf(component?.id ?? "");
  const id = master?.concept.elements[0]?.id ?? "";
  await act(() =>
    page.getByRole("button", { exact: true, name: "Move Hello" }).click()
  );
  await act(() =>
    page.getByRole("button", { exact: true, name: "Move Hello" }).click({
      button: "right",
    })
  );
  await act(() => page.getByRole("menuitem", { name: "Duplicate" }).click());
  await expect
    .poll(() => pageOf("home")?.concept.elements[0]?.group?.elements.length)
    .toBe(2);
  expect(
    pageOf("home")?.concept.elements[0]?.instance?.overrides?.[id]
  ).toEqual({ text: "Hi there" });
});

it("gives a component Hover and Pressed states that every instance takes", async () => {
  await page.viewport(1440, 900);
  document.body.append(host);
  await act(() => root.render(<Board />));
  const layer = page.getByRole("button", { exact: true, name: "Move Hello" });
  await act(() => layer.click());
  await act(() => layer.click({ button: "right" }));
  await act(() =>
    page.getByRole("menuitem", { name: "Create component" }).click()
  );
  await act(() =>
    page.getByRole("button", { name: "Edit main component" }).click()
  );
  const [component] = siteComponentsOf(board);
  await act(() =>
    page.getByRole("button", { exact: true, name: "Hover state" }).click()
  );
  await expect
    .poll(() => pageOf(component?.id ?? "")?.concept.elements[0]?.group)
    .toMatchObject({
      stateful: true,
      triggers: [{ from: 0, on: "hover", to: 1 }],
    });
  // Back on the page, the instance holds both variants and the trigger.
  const states = () =>
    pageOf("home")?.concept.elements[0]?.group?.elements[0]?.group;
  await expect.poll(() => states()?.elements.length).toBe(2);
  expect(states()?.elements.map((e) => e.stateName)).toEqual([
    "Default",
    "Hover",
  ]);
  expect(states()?.triggers).toEqual([{ from: 0, on: "hover", to: 1 }]);
});

it("opens the main component on a double-click on an instance, as Framer does", async () => {
  await page.viewport(1440, 900);
  document.body.append(host);
  await act(() => root.render(<Board />));
  const layer = page.getByRole("button", { exact: true, name: "Move Hello" });
  await act(() => layer.click());
  await act(() => layer.click({ button: "right" }));
  await act(() =>
    page.getByRole("menuitem", { name: "Create component" }).click()
  );
  const [component] = siteComponentsOf(board);
  const [instance] = pageOf("home")?.concept.elements ?? [];
  await act(() =>
    host
      .querySelector(`[data-move-id="${instance?.id}"]`)
      ?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }))
  );
  // The builder now shows the component's own frame.
  await expect
    .poll(() =>
      host.querySelector(".page-design__sheet")?.getAttribute("data-page-width")
    )
    .toBe(String(pageOf(component?.id ?? "")?.width));
  const master = pageOf(component?.id ?? "");
  expect(
    host.querySelector(
      `[data-move-id="${master?.concept.elements[0]?.id ?? ""}"]`
    )
  ).not.toBeNull();
});
