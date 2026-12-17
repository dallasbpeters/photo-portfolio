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
const instance = createInstance(
  { id: "card", info: { name: "Card" }, page: cardPage },
  "copy"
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
  // A copy's own words are Content mode's.
  setBuilderMode("content");
  await page.viewport(1440, 900);
  document.body.append(host);
  await act(() => root.render(<Board />));
  // Pick the section on the canvas: its fields list what its slot holds.
  // The editor is still settling as it mounts (the kit's styles and the
  // insert panel update it after the first render), and a pick made in that
  // window can be lost. Each click opens the section's panel afresh, so a
  // second click must wait long enough for the first one's panel to show;
  // clicking again sooner only restarts it.
  const cardToggle = () =>
    [
      ...host.querySelectorAll<HTMLButtonElement>(
        ".review-concepts__element-toggle"
      ),
    ].find((b) => b.textContent?.toLowerCase().includes("card"));
  // The section's heading on the canvas itself, not one of the same name in
  // the builder's panels.
  const canvasHeading = () =>
    host.querySelector<HTMLElement>("section.site-section#list h2");
  await expect.poll(canvasHeading).toBeTruthy();
  const pickSection = async () => {
    const heading = canvasHeading();
    if (heading) {
      await page.elementLocator(heading).click();
    }
    await expect.poll(cardToggle, { timeout: 5000 }).toBeTruthy();
  };
  await pickSection().catch(pickSection);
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
  // Room for a second pick on a slow run.
}, 30_000);
