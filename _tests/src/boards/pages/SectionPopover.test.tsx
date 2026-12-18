import "../../../../src/index.css";
import { act } from "react";
import { afterEach, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import { setBuilderMode } from "../../../../src/boards/pages/builderMode";
import {
  cleanup,
  host,
  latest,
  mount,
  pickSection,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

afterEach(async () => {
  setBuilderMode("design");
  await cleanup();
});

const section = (id: string, heading: string) => ({
  anchor: id,
  body: "Words",
  eyebrow: "",
  heading,
  href: "",
  id,
  linkLabel: "",
  placement: "section" as const,
});

const panel = () => document.querySelector<HTMLElement>(".section-dock");

/** A press on the canvas, as a pointer press. */
const press = (target: Element, x: number, y: number) =>
  act(() => {
    target.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        button: 0,
        clientX: x,
        clientY: y,
      })
    );
  });

it("opens a section's properties in the right panel when it is clicked on the canvas", async () => {
  // Words and what reads the CMS are Content mode's.
  setBuilderMode("content");
  await page.viewport(1440, 1000);
  await mount(
    {
      boxes: {},
      concept: { ...createConcept(), elements: [] },
      height: 400,
      kitId: null,
      route: { description: "", home: true, slug: "home", title: "Home" },
      sections: [section("mission", "Mission"), section("pretext", "Pretext")],
      version: 1,
      width: 900,
    },
    { pick: false }
  );
  const second = host.querySelector<HTMLElement>(".site-section#pretext");
  if (!second) {
    throw new Error("No Pretext section on the canvas");
  }
  second.scrollIntoView();
  const box = second.getBoundingClientRect();
  await press(second, box.left + 40, box.top + 20);
  // The panel is the clicked section's, in the right panel, as in Framer.
  const open = panel();
  expect(open?.getAttribute("aria-label")).toBe("Pretext properties");
  expect(open?.closest(".page-builder__inspector")).toBeTruthy();
  // The canvas outlines it, on the frame after the pick.
  await expect
    .poll(() => second.hasAttribute("data-section-picked"))
    .toBe(true);
  // Its fields edit that section.
  const heading = open?.querySelector<HTMLInputElement>(
    '[aria-label="Section heading"]'
  );
  if (!heading) {
    throw new Error("No heading field in the panel");
  }
  await userEvent.fill(heading, "Pretext study");
  await userEvent.keyboard("{Enter}");
  await act(() => heading.blur());
  expect(latest?.sections?.find((s) => s.id === "pretext")?.heading).toBe(
    "Pretext study"
  );
  // Esc closes it.
  await userEvent.keyboard("{Escape}");
  expect(panel()).toBeNull();
  // Clicking another section opens that one; empty canvas closes it.
  const first = host.querySelector<HTMLElement>(".site-section#mission");
  if (first) {
    first.scrollIntoView();
    const r = first.getBoundingClientRect();
    await press(first, r.left + 40, r.top + 20);
  }
  expect(panel()?.getAttribute("aria-label")).toBe("Mission properties");
  const workspace = host.querySelector(".page-builder__workspace");
  if (workspace) {
    await press(workspace, 5, 5);
  }
  expect(panel()).toBeNull();
});

it("lists the page's sections in Layers, and picks one from there", async () => {
  await mount(
    {
      boxes: {},
      concept: { ...createConcept(), elements: [] },
      height: 400,
      kitId: null,
      route: { description: "", home: true, slug: "home", title: "Home" },
      sections: [section("mission", "Mission"), section("pretext", "Pretext")],
      version: 1,
      width: 900,
    },
    { pick: false }
  );
  expect(panel()).toBeNull();
  await pickSection("Pretext");
  const rows = [
    ...host.querySelectorAll('[aria-label="Sections"] .page-builder__layer'),
  ].map((r) => r.textContent);
  expect(rows).toEqual(["Section Mission", "Section Pretext"]);
  expect(panel()?.getAttribute("aria-label")).toBe("Pretext properties");
});

it("opens a card inside a section in its own panel, and the canvas shows each edit", async () => {
  // Words and what reads the CMS are Content mode's.
  setBuilderMode("content");
  await page.viewport(1440, 1000);
  const card = {
    ...createConceptElement("card"),
    id: "mission-card",
    text: "Mission\nWhat we do",
  };
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 400,
    kitId: null,
    route: { description: "", home: true, slug: "home", title: "Home" },
    sections: [
      {
        ...section("about", "About"),
        slot: { elements: [card] },
      },
    ],
    version: 1,
    width: 900,
  });
  const drawn = host.querySelector<HTMLElement>(
    '.site-section#about [data-element-id="mission-card"]'
  );
  if (!drawn) {
    throw new Error("The card is not marked on the canvas");
  }
  drawn.scrollIntoView();
  const box = drawn.getBoundingClientRect();
  await press(
    drawn.querySelector("strong") ?? drawn,
    box.left + 20,
    box.top + 20
  );
  const open = panel();
  // The card's own panel, not the section's.
  expect(open?.getAttribute("aria-label")).toBe("Mission properties");
  const title = open?.querySelector<HTMLInputElement>(
    '[aria-label="Card title"]'
  );
  if (!title) {
    throw new Error("No card title field");
  }
  await userEvent.fill(title, "Our mission");
  // Saved where the card sits…
  expect(latest?.sections?.[0]?.slot?.elements[0]?.text.split("\n")[0]).toBe(
    "Our mission"
  );
  // …and drawn on the canvas.
  await expect
    .poll(
      () =>
        host.querySelector(
          '.site-section#about [data-element-id="mission-card"] strong'
        )?.textContent
    )
    .toBe("Our mission");
  // Its width, as any layer's, in the Style panel's Size: typed in px.
  // Design mode has it, beside the words typed by hand (the CMS fills none).
  await act(() => setBuilderMode("design"));
  expect(panel()?.querySelector('[aria-label="Card title"]')).toBeTruthy();
  const width = panel()?.querySelector<HTMLInputElement>(
    'input[aria-label="Width"]'
  );
  await userEvent.fill(width as HTMLInputElement, "200");
  expect(latest?.sections?.[0]?.slot?.elements[0]?.layoutItem?.width).toEqual({
    mode: "fixed",
    value: 200,
  });
});

it("drags a component to a new place in a section's list", async () => {
  await page.viewport(1440, 1000);
  const first = {
    ...createConceptElement("card"),
    id: "first-card",
    text: "First\nOne",
  };
  const second = {
    ...createConceptElement("card"),
    id: "second-card",
    text: "Second\nTwo",
  };
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 400,
    kitId: null,
    route: { description: "", home: true, slug: "home", title: "Home" },
    sections: [
      { ...section("about", "About"), slot: { elements: [first, second] } },
    ],
    version: 1,
    width: 900,
  });
  const inspector = host.querySelector(".page-builder__inspector");
  const rows = [
    ...(inspector?.querySelectorAll(".review-concepts__sortable") ?? []),
  ];
  const row = (word: string) =>
    rows.find((el) => el.textContent?.includes(word));
  const handle = row("Second")?.querySelector(".review-concepts__handle");
  const target = row("First");
  if (!(handle && target)) {
    throw new Error("The section's list did not draw");
  }
  const init = {
    bubbles: true,
    cancelable: true,
    clientY: target.getBoundingClientRect().top + 2,
    dataTransfer: new DataTransfer(),
  };
  await act(() => {
    handle.dispatchEvent(new DragEvent("dragstart", init));
  });
  await act(() => {
    target.dispatchEvent(new DragEvent("dragover", init));
    target.dispatchEvent(new DragEvent("drop", init));
  });
  expect(latest?.sections?.[0]?.slot?.elements.map((el) => el.id)).toEqual([
    "second-card",
    "first-card",
  ]);
});

it("gives a section's part the whole Style panel in Design, and only its content in Content", async () => {
  await page.viewport(1440, 900);
  const words = {
    ...createConceptElement("text"),
    id: "mission-words",
    text: "Our mission",
  };
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    route: { description: "", home: true, slug: "home", title: "Home" },
    sections: [{ ...section("about", "About"), slot: { elements: [words] } }],
    version: 1,
    width: 900,
  });
  const drawn = host.querySelector<HTMLElement>(
    '.site-section#about [data-element-id="mission-words"]'
  );
  if (!drawn) {
    throw new Error("The words are not marked on the canvas");
  }
  drawn.scrollIntoView();
  const box = drawn.getBoundingClientRect();
  await press(drawn, box.left + 4, box.top + 4);
  const groups = () =>
    [...(panel()?.querySelectorAll(".style-panel__group > summary") ?? [])].map(
      (title) => title.textContent ?? ""
    );
  // Design: its spacing, size, position, type and fill, as a canvas layer's.
  for (const group of ["Spacing", "Size", "Position", "Text", "Fill"]) {
    expect(groups().some((title) => title.startsWith(group))).toBe(true);
  }
  await page.getByRole("button", { exact: true, name: "Content" }).click();
  try {
    // Content: what it says, and nothing of its look.
    expect(groups()).toEqual([]);
    await expect
      .element(page.getByRole("textbox", { name: "Text content" }))
      .toHaveValue("Our mission");
  } finally {
    await page.getByRole("button", { exact: true, name: "Design" }).click();
  }
});

it("gives a group listed in a section the Style panel a picked one has", async () => {
  await page.viewport(1440, 1000);
  const group = {
    ...createConceptElement("group"),
    group: { elements: [], gap: 8, layout: "column" as const },
    id: "row-group",
  };
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 400,
    kitId: null,
    route: { description: "", home: true, slug: "home", title: "Home" },
    sections: [{ ...section("about", "Pretext"), slot: { elements: [group] } }],
    version: 1,
    width: 900,
  });
  const drawn = host.querySelector(".site-section#about") as HTMLElement;
  drawn.scrollIntoView();
  const box = drawn.getBoundingClientRect();
  await press(drawn, box.left + 40, box.top + 20);
  // Opened from the section's own list, not picked on the canvas.
  const row = [
    ...(panel()?.querySelectorAll<HTMLButtonElement>(
      ".review-concepts__element-toggle"
    ) ?? []),
  ].find((b) => b.textContent?.toLowerCase().includes("group"));
  if (row?.getAttribute("aria-expanded") !== "true") {
    await act(() => row?.click());
  }
  // The same Layout and Fill groups, with no second set of layout controls.
  const style = panel()?.querySelector(".style-panel");
  expect(style?.textContent).toContain("Layout");
  expect(style?.textContent).toContain("Fill");
  const radius = style?.querySelector<HTMLInputElement>(
    'input[aria-label="Radius"]'
  );
  await userEvent.fill(radius as HTMLInputElement, "12");
  expect(latest?.sections?.[0]?.slot?.elements[0]?.radius).toBe(12);
});
