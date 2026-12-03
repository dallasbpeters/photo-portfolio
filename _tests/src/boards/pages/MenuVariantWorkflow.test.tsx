import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import {
  createInstance,
  instanceChildId,
} from "../../../../config/pageComponents.js";
import { cleanPageDesign } from "../../../../config/pageDesign.js";
import {
  cleanup,
  host,
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";
import { runSiteStates } from "../../../../src/components/review/siteStates";
import { layoutMarkup } from "../../../../src/sites/renderSitePage";

vi.mock("../../../../src/boards/brand/ActiveBrand", async (original) => ({
  ...(await original<
    typeof import("../../../../src/boards/brand/ActiveBrand")
  >()),
  useActiveBrand: () => null,
}));

afterEach(cleanup);

const menu = {
  ...createConceptElement("canvas"),
  canvasComponent: {
    height: 60,
    id: "menu",
    kitId: "",
    layers: ["Menu", "Close"].map((body, i) => ({
      body,
      config: null,
      fontSize: 18,
      height: 30,
      imageUrl: null,
      kind: "text" as const,
      lid: body.toLowerCase(),
      thumbUrl: null,
      width: 150,
      x: 0,
      y: 30 * i,
    })),
    name: "Menu Button",
    placement: {},
    props: [],
    updatedAt: "",
    width: 150,
  },
  id: "menu-button",
  text: "Menu Button",
};
const design = {
  boxes: { [menu.id]: { height: 60, width: 150, x: 40, y: 20 } },
  concept: { ...createConcept(), elements: [menu] },
  height: 450,
  kitId: null,
  version: 1 as const,
  width: 720,
};

const button = (name: string, parent: ParentNode = host) => {
  const found = [...parent.querySelectorAll("button")].find(
    (el) => (el.getAttribute("aria-label") || el.textContent.trim()) === name
  );
  if (!found) {
    throw new Error(`Missing button "${name}"`);
  }
  return found;
};
async function changeField(label: string, value: string) {
  const field = host.querySelector<HTMLInputElement>(
    `input[aria-label="${label}"]`
  );
  if (!field) {
    throw new Error(`Missing field "${label}"`);
  }
  await act(() => {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set;
    setter?.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
async function choose(label: string, name: string) {
  await act(() => button(label).click());
  const item = [
    ...document.querySelectorAll<HTMLElement>('[role="option"]'),
  ].find((option) => option.textContent.trim() === name);
  if (!item) {
    throw new Error(`Missing option "${name}" for ${label}`);
  }
  await act(() => {
    item.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, pointerType: "mouse" })
    );
    item.click();
  });
}
async function pickLayer(index: number, lid: string) {
  const art = host.querySelectorAll(".page-builder__artboard-frame")[index];
  const layer = art?.querySelector<HTMLElement>(`[data-canvas-layer="${lid}"]`);
  if (!layer) {
    throw new Error(`Missing artboard layer ${lid}`);
  }
  await act(() => layer.click());
}
it("creates a click-driven menu without a hover trigger and previews its initial variant in place", async () => {
  await mount(design);
  const layer = host.querySelector<HTMLButtonElement>(
    "button.page-builder__layer"
  );
  expect(layer).toBeTruthy();
  await act(() => layer?.click());
  await act(() => button("Create variants").click());
  expect(latest?.concept.elements[0].group?.triggers ?? []).toEqual([]);
  expect(host.querySelectorAll(".page-builder__artboard-label")).toHaveLength(
    2
  );
  await changeField("Variant name", "Open");
  await pickLayer(0, "close");
  await changeField("Variant name", "Closed");
  await changeField("Layer opacity (%)", "0");
  await pickLayer(0, "menu");
  await choose("Layer click switches to", "Open");
  await pickLayer(1, "menu");
  await changeField("Layer opacity (%)", "0");
  await pickLayer(1, "close");
  await choose("Layer click switches to", "Closed");
  await act(() => button("Preview component").click());
  const preview = host.querySelector<HTMLElement>(
    '[aria-label="Component preview"]'
  );
  if (!preview) {
    throw new Error("Missing component preview");
  }
  const state = (root: ParentNode) =>
    root.querySelector<HTMLElement>("[data-variant]")?.dataset.variant;
  expect(latest?.concept.elements[0].group?.triggers).toEqual([
    { from: 0, on: "click", source: "menu", to: 1 },
    { from: 1, on: "click", source: "close", to: 0 },
  ]);
  expect(state(preview)).toBe("Open");
  await pickLayer(0, "menu");
  expect(state(preview), preview.textContent).toBe("Closed");
  expect(
    preview.querySelector<HTMLElement>('[data-canvas-layer="close"]')?.style
      .opacity
  ).toBe("0");
  await act(() => button("Menu", preview).click());
  expect(state(preview)).toBe("Open");
  await act(() => button("Close", preview).click());
  expect(state(preview)).toBe("Closed");
  await act(() => button("Menu", preview).click());
  await act(() => button("Restart preview", preview).click());
  expect(state(preview)).toBe("Closed");
  const bar = host.querySelector(".page-builder__component-bar");
  if (!bar) {
    throw new Error("Missing component toolbar");
  }
  await act(() => button("Page", bar).click());
  const stage = host.querySelector(".page-builder__stage");
  if (!stage) {
    throw new Error("Missing page canvas");
  }
  expect(state(stage)).toBe("Closed");
  expect(
    stage.querySelector<HTMLElement>('[data-canvas-layer="close"]')?.style
      .opacity
  ).toBe("0");
  await act(() => {
    host
      .querySelector('[role="dialog"]')
      ?.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, ctrlKey: true, key: "d" })
      );
  });
  expect(latest?.concept.elements).toHaveLength(2);
  await act(() => button("Preview").click());
  const [first, second] = host.querySelectorAll<HTMLElement>(".concept-states");
  await act(() => button("Menu", first).click());
  expect([state(first), state(second)]).toEqual(["Open", "Closed"]);
  await act(() => button("Close", first).click());
  expect([state(first), state(second)]).toEqual(["Closed", "Closed"]);
});

it("keeps a layer marked hidden until shown off the design canvas and selectable in Layers", async () => {
  await mount({ ...design, interactions: { hidden: [menu.id], rules: [] } });
  const target = host.querySelector<HTMLElement>(
    '[data-page-layer="menu-button"]'
  );
  expect(target?.hasAttribute("inert")).toBe(true);
  expect(target?.hasAttribute("data-editor-hidden")).toBe(true);
  expect(host.querySelector('[data-move-id="menu-button"]')).toBeNull();
  const row = host.querySelector<HTMLButtonElement>(".page-builder__layer");
  expect(row).toBeTruthy();
  await act(() => row?.click());
  const toggle = [...host.querySelectorAll("label")]
    .find((label) =>
      label.textContent.includes("Hidden until an interaction shows it")
    )
    ?.querySelector<HTMLInputElement>("input");
  expect(toggle?.checked).toBe(true);
  await act(() => toggle?.click());
  expect(host.querySelector('[data-move-id="menu-button"]')).toBeTruthy();
});

it("retains a linked menu's hidden panel and click rule after saving two placed copies", async () => {
  const open = {
    ...createConceptElement("button"),
    id: "open",
    text: "Open menu",
  };
  const panel = {
    ...createConceptElement("text"),
    id: "panel",
    text: "Company Tools",
  };
  const master = {
    ...design,
    concept: { ...createConcept(), elements: [open, panel] },
    interactions: {
      hidden: [panel.id],
      rules: [
        {
          action: "show" as const,
          id: "open-panel",
          on: "click" as const,
          source: open.id,
          target: panel.id,
        },
      ],
    },
  };
  const component = { id: "menu-master", info: { name: "Menu" }, page: master };
  const copies = ["first", "second"].map((id) => createInstance(component, id));
  const saved = cleanPageDesign({
    ...design,
    concept: { ...createConcept(), elements: copies },
  });
  if (!saved) {
    throw new Error("Menu page did not survive save");
  }
  await mount(saved);
  const child = (id: string, lid: string) =>
    host.querySelector<HTMLElement>(
      `[data-page-layer="${instanceChildId(id, lid)}"]`
    );
  expect(child("first", "panel")?.hasAttribute("data-editor-hidden")).toBe(
    true
  );
  expect(child("second", "panel")?.hasAttribute("inert")).toBe(true);
  await act(() => button("Preview").click());
  await act(() => child("first", "open")?.click());
  expect(child("first", "panel")?.hasAttribute("data-ix-hidden")).toBe(false);
  expect(child("first", "panel")?.hasAttribute("inert")).toBe(false);
  expect(child("second", "panel")?.hasAttribute("data-ix-hidden")).toBe(true);
});

it("keeps nested element clicks and their timing through save, reopen, and HTML preview", async () => {
  const toggle = {
    ...createConceptElement("button"),
    id: "toggle",
    text: "Show navigation",
  };
  const closed = {
    ...createConceptElement("group"),
    group: { elements: [toggle] },
    id: "closed",
    stateName: "Closed",
  };
  const open = {
    ...createConceptElement("text"),
    id: "open",
    stateName: "Open",
    text: "Navigation",
  };
  const root = {
    ...createConceptElement("group"),
    group: { elements: [closed, open], stateful: true },
    id: "nav",
    text: "Nav",
  };
  const page = { ...design, concept: { ...createConcept(), elements: [root] } };
  await mount(page);
  await act(() =>
    host.querySelector<HTMLButtonElement>('[data-layer-id="nav"]')?.click()
  );
  await act(() => button("Edit component").click());
  const children = host.querySelector('[aria-label="Layers in Closed"]');
  if (!children) {
    throw new Error("Missing variant layers");
  }
  await act(() => button("Show navigation", children).click());
  await choose("Element click switches to", "Open");
  await changeField("Layer transition (ms)", "650");
  await changeField("Layer delay (ms)", "40");
  await choose("Layer easing", "Linear");
  const saved = cleanPageDesign(latest);
  if (!saved) {
    throw new Error("Missing persisted variants");
  }
  expect(saved.concept.elements[0].group?.triggers?.[0]).toMatchObject({
    delay: 40,
    duration: 650,
    easing: "linear",
    elementId: "toggle",
    from: 0,
    to: 1,
  });
  await cleanup();
  await mount(saved);
  await act(() => button("Preview").click());
  const trigger = host.querySelector<HTMLElement>(
    '[data-variant-source="toggle:"] button'
  );
  if (!trigger) {
    throw new Error("Missing nested click source");
  }
  await act(() => trigger.click());
  expect(host.querySelector('[data-variant="Open"]')).toBeNull();
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 65)));
  expect(
    host.querySelector<HTMLElement>('[data-variant="Open"]')?.style
      .animationTimingFunction
  ).toBe("linear");
  const html = document.createElement("div");
  html.innerHTML = layoutMarkup(saved, "desktop", { pageHref: () => "#" });
  runSiteStates(html, 200);
  html
    .querySelector<HTMLButtonElement>('[data-variant-source="toggle:"] button')
    ?.click();
  expect(html.querySelector<HTMLElement>('[data-variant="Open"]')?.hidden).toBe(
    true
  );
  await new Promise((resolve) => setTimeout(resolve, 65));
  const shown = html.querySelector<HTMLElement>('[data-variant="Open"]');
  expect(shown?.hidden).toBe(false);
  expect(shown?.style.animationDuration).toBe("650ms");
  expect(shown?.style.animationTimingFunction).toBe("linear");
});
