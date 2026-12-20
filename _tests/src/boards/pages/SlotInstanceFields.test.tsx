import "../../../../src/index.css";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import {
  createInstance,
  siteComponentsOf,
} from "../../../../config/pageComponents.js";
import {
  type PageDesign,
  pageDesignOf,
} from "../../../../config/pageDesign.js";
import { setBuilderMode } from "../../../../src/boards/pages/builderMode";
import { PageCanvasEditor } from "../../../../src/boards/pages/PageCanvasEditor";
import { kit } from "../../../../src/boards/pages/pageCanvasTestHarness";
import { SiteComponentsContext } from "../../../../src/boards/pages/siteComponents";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

vi.mock("../../../../src/boards/brand/ActiveBrand", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../../../src/boards/brand/ActiveBrand")
  >()),
  useActiveBrand: () => ({ kit, kits: [kit] }),
}));

/** A site component in a section's slot (as a CMS list holds it) keeps its own text. */

const title = { ...createConceptElement("text"), id: "title", text: "Title" };
const cardPage: PageDesign = {
  boxes: { title: { height: 40, width: 200, x: 0, y: 0 } },
  component: { name: "Card" },
  concept: { ...createConcept(), elements: [title] },
  height: 120,
  kitId: kit.id,
  version: 1,
  width: 240,
};
const cardFrame: BoardItem = {
  ...BLANK_ITEM,
  body: "Card",
  config: { pageDesign: cardPage },
  height: 120,
  id: "card",
  kind: "frame",
  width: 240,
  x: 600,
  y: 0,
  z: 0,
};
// An id no other test uses. Whether a layer's fields are open is remembered
// in localStorage by the layer's id, and every test file shares that storage:
// ConceptWords.test opens a layer called "copy", and when it ran first this
// one's row arrived open, without the summary ("Card") it is found by.
const instance = createInstance(
  { id: "card", info: { name: "Card" }, page: cardPage },
  "slot-instance-fields-copy"
);
const home: BoardItem = {
  ...BLANK_ITEM,
  body: "Home",
  config: {
    pageDesign: {
      boxes: {},
      concept: { ...createConcept(), elements: [] },
      height: 600,
      kitId: kit.id,
      sections: [
        {
          anchor: "list",
          body: "",
          eyebrow: "",
          heading: "List",
          href: "",
          id: "list",
          linkLabel: "",
          placement: "section",
          slot: { elements: [instance] },
        },
      ],
      version: 1,
      width: 1000,
    } satisfies PageDesign,
  },
  height: 300,
  id: "home",
  kind: "frame",
  width: 500,
  x: 0,
  y: 0,
  z: 0,
};

let board: BoardItem[] = [];

function Board() {
  const [items, setItems] = useState([home, cardFrame]);
  board = items;
  return (
    <SiteComponentsContext.Provider
      value={{
        components: siteComponentsOf(items),
        create: () => "",
        open: () => undefined,
      }}
    >
      <PageCanvasEditor
        frame={items[0] ?? home}
        onChange={(pageDesign) =>
          setItems((list) =>
            list.map((item) =>
              item.id === "home"
                ? { ...item, config: { ...item.config, pageDesign } }
                : item
            )
          )
        }
        onClose={() => undefined}
      />
    </SiteComponentsContext.Provider>
  );
}

const host = document.createElement("div");
const root = createRoot(host);
afterEach(async () => {
  setBuilderMode("design");
  await act(() => root.unmount());
  host.remove();
});

it("edits a site component's text in a section's slot, without a CMS field", async () => {
  // The layer list remembers what was left open in this browser, and every
  // test file shares it. One that opened a layer with this copy's id would
  // open it here too, and an open layer's toggle shows its kind, not "Card".
  localStorage.removeItem("admin-open-items");
  // A copy's own words are Content mode's.
  setBuilderMode("content");
  await page.viewport(1440, 900);
  document.body.append(host);
  await act(() => root.render(<Board />));
  // Pick the section in Layers: its fields list what its slot holds. A click
  // on the canvas can land on the "+" that follows the pointer (it sits on
  // the section's middle, at the foot of the window when the section runs
  // past it), and a press on that "+" picks nothing however often it is
  // tried. Picking on the canvas is SectionPopover.test's to check.
  const cardToggle = () =>
    [
      ...host.querySelectorAll<HTMLButtonElement>(
        ".review-concepts__element-toggle"
      ),
    ].find((b) => b.textContent?.toLowerCase().includes("card"));
  const layersTab = [
    ...host.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
  ].find((b) => b.textContent?.startsWith("Layers"));
  await act(() => layersTab?.click());
  const row = () =>
    host.querySelector<HTMLButtonElement>(
      '[aria-label="Sections"] .page-builder__layer'
    );
  await expect.poll(row).toBeTruthy();
  // The editor is still settling as it mounts, and a pick made in that window
  // can be lost (CI on a busy run). Picking the same section again only sets
  // the same pick, so pick until the section's fields show. Its fields
  // build their slot's component list after the pick, which on a busy run
  // takes several seconds.
  await expect
    .poll(
      async () => {
        if (!cardToggle()) {
          await act(() => row()?.click());
        }
        return cardToggle();
      },
      { interval: 250, timeout: 10_000 }
    )
    .toBeTruthy();
  const toggle = cardToggle();
  await act(() => toggle?.click());
  await expect.element(page.getByText("Component: Card")).toBeVisible();
  await userEvent.fill(page.getByLabelText("Title", { exact: true }), "Ours");
  await userEvent.keyboard("{Enter}");
  const slotted = () =>
    pageDesignOf(board.find((i) => i.id === "home")?.config ?? null)
      ?.sections?.[0]?.slot?.elements[0];
  await expect
    .poll(() => slotted()?.instance?.overrides?.title)
    .toEqual({ text: "Ours" });
  expect(slotted()?.group?.elements[0]?.text).toBe("Ours");
}, 30_000);
