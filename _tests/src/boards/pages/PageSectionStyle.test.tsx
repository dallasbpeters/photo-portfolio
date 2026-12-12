import "../../../../src/index.css";
import { act } from "react";
import { afterEach, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { createConcept } from "../../../../config/conceptDefaults.js";
import { cleanPageSections } from "../../../../config/pageSections.js";
import { linksToContent } from "../../../../config/stageHeader.js";
import {
  cleanup,
  host,
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";
import { IMAGE_TOOLS } from "../../../../src/boards/studio/tools";

afterEach(async () => {
  await cleanup();
});

const choose = async (select: string, option: string) => {
  await page.getByRole("combobox", { name: select }).click();
  await page.getByRole("option", { exact: true, name: option }).click();
};

it("lays out the hero and gives a section a gradient fill from the builder", async () => {
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: [
      {
        anchor: "hero",
        body: "",
        eyebrow: "",
        heading: "Welcome",
        href: "",
        id: "hero",
        linkLabel: "",
        placement: "hero",
      },
    ],
    version: 1,
    width: 900,
  });
  const heading = () =>
    host.querySelector<HTMLElement>(".site-section--hero h1");
  const before = Number.parseFloat(
    getComputedStyle(heading() as Element).fontSize
  );

  await choose("Heading size", "Small");
  expect(latest?.sections?.[0]?.layout?.headingSize).toBe("small");
  const after = Number.parseFloat(
    getComputedStyle(heading() as Element).fontSize
  );
  expect(after).toBeLessThan(before);

  await choose("Section position", "Center");
  const hero = host.querySelector<HTMLElement>(".site-section--hero");
  expect(hero && getComputedStyle(hero).textAlign).toBe("center");

  await choose("Section fill", "Linear gradient");
  expect(latest?.sections?.[0]?.fill?.kind).toBe("linear");
  await act(() => new Promise((done) => requestAnimationFrame(done)));
  expect(
    getComputedStyle(host.querySelector(".site-section--hero") as Element)
      .backgroundImage
  ).toContain("linear-gradient");
});

it("reopens a Studio background as it was left, and scrolls a fixed-height section", async () => {
  const tool = IMAGE_TOOLS.find((t) => (t.group ?? "Images") === "Images");
  if (!tool) {
    throw new Error("No Studio picture tool");
  }
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: [
      {
        anchor: "work",
        body: "Long words. ".repeat(400),
        eyebrow: "",
        heading: "Work",
        href: "",
        id: "work",
        image: {
          fit: "cover",
          opacity: 100,
          position: "center",
          studio: { tool: tool.id, values: {} },
          url: "https://example.com/bg.png",
        },
        linkLabel: "",
        placement: "section",
      },
    ],
    version: 1,
    width: 900,
  });

  await page
    .getByRole("button", { name: `Edit in Studio (${tool.name})` })
    .click();
  await expect
    .element(page.getByRole("button", { exact: true, name: tool.name }))
    .toHaveAttribute("aria-pressed", "true");
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("dialog", { name: "Section background" }))
    .not.toBeInTheDocument();

  const height = page.getByRole("spinbutton", {
    name: "Fixed height (% of window, 0: grow)",
  });
  await height.fill("40");
  await height.element().blur();
  await act(() => new Promise((done) => requestAnimationFrame(done)));
  expect(latest?.sections?.[0]?.layout?.height).toBe(40);
  const section = host.querySelector<HTMLElement>("#work");
  expect(section && getComputedStyle(section).overflowY).toBe("auto");
  expect(section && section.scrollHeight > section.clientHeight).toBe(true);
});

it("keeps a Studio background's tool and settings, and drops bad ones", () => {
  const [kept, dropped] = cleanPageSections([
    {
      anchor: "a",
      id: "a",
      image: {
        studio: { tool: "mesh", values: { "bad key!": 1, hue: 20 } },
        url: "https://example.com/a.png",
      },
      layout: { height: 250 },
    },
    {
      anchor: "b",
      id: "b",
      image: {
        studio: { tool: "<script>", values: {} },
        url: "https://example.com/b.png",
      },
    },
  ]);
  expect(kept?.image?.studio).toEqual({ tool: "mesh", values: { hue: 20 } });
  expect(kept?.layout?.height).toBe(100);
  expect(dropped?.image?.studio).toBeUndefined();
});

it("points the menu's links at the Content sections", () => {
  const props = linksToContent(
    { links: [{ label: "Old", link: "", newTab: false, tint: "#123456" }] },
    [
      { anchor: "top", heading: "Hi", placement: "hero" },
      { anchor: "work", heading: "Work", placement: "section" },
      { anchor: "about", heading: "", placement: "section" },
      { anchor: "end", heading: "Bye", placement: "footer" },
    ]
  );
  expect(props.links).toEqual([
    { label: "Work", link: "#work", newTab: false, tint: "#123456" },
    { label: "about", link: "#about", newTab: false, tint: "#C9B79C" },
  ]);
});

it("draws the components in a section's slot, in the slot's layout", async () => {
  await mount({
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
        slot: {
          elements: [
            { id: "a", kind: "button", text: "First" },
            { id: "b", kind: "button", text: "Second" },
          ],
          layout: "row",
        },
      },
    ]),
    version: 1,
    width: 900,
  });
  const items = host.querySelector<HTMLElement>(
    "#work .site-section__slot .concept-slot__items"
  );
  expect(items?.dataset.direction).toBe("row");
  expect(items?.textContent).toContain("First");
  expect(items?.textContent).toContain("Second");
  // The builder's own heading style stays off the page's headings.
  const heading = host.querySelector("#work h2") as Element;
  expect(Number.parseFloat(getComputedStyle(heading).fontSize)).toBeGreaterThan(
    20
  );
  expect(getComputedStyle(heading).textTransform).toBe("none");
});

it("draws the Stage header's opening card on the canvas, under its bar", async () => {
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      {
        anchor: "menu",
        id: "menu",
        placement: "stage",
        stage: {
          frontCard: { sectionText: "Body words", sectionTitle: "Opening" },
        },
      },
    ]),
    version: 1,
    width: 900,
  });
  const front = host.querySelector<HTMLElement>(".site-stage-front");
  expect(front?.querySelector("h1")?.textContent).toBe("Opening");
  expect(front?.textContent).toContain("Body words");
  // The page's own layers stay clickable through it.
  expect(front && getComputedStyle(front).pointerEvents).toBe("none");
});

it("draws the Stage header's bar on the canvas itself, with no frame", async () => {
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      {
        anchor: "menu",
        id: "menu",
        placement: "stage",
        stage: { button: { label: "More about us" }, logo: { text: "Brand" } },
      },
    ]),
    version: 1,
    width: 900,
  });
  const stage = host.querySelector(".site-stage");
  expect(stage?.querySelector("iframe")).toBeNull();
  expect(stage?.querySelector(".stm-root")?.textContent).toContain("Brand");
  expect(stage?.querySelector(".stm-trigger")?.textContent).toContain(
    "More about us"
  );
  // Its fields are there at once, read from its own settings list.
  await expect
    .element(page.getByText("Opening card", { exact: true }).first())
    .toBeInTheDocument();
});

it("draws the Stage Menu's header slots on the canvas, with fields for all four", async () => {
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      {
        anchor: "menu",
        id: "menu",
        placement: "stage",
        stage: {
          endSlot: { elements: [{ id: "e", kind: "button", text: "Book" }] },
          logo: { text: "Brand" },
          startSlot: { elements: [{ id: "s", kind: "button", text: "Shop" }] },
        },
      },
    ]),
    version: 1,
    width: 900,
  });
  const root = host.querySelector(".site-stage .stm-root");
  expect(root?.querySelector(".stm-start .stm-slot-start")?.textContent).toBe(
    "Shop"
  );
  const end = root?.querySelector(".stm-end");
  expect(end?.querySelector(".stm-slot-end")?.textContent).toBe("Book");
  // The slot sits before the Menu button.
  expect(end?.lastElementChild?.classList.contains("stm-trigger")).toBe(true);
  await Promise.all(
    [
      "Header start slot",
      "Header end slot",
      "Panel top slot",
      "Panel bottom slot",
    ].map((label) =>
      expect
        // Each named with where it shows ("… (beside the logo)").
        .element(page.getByText(label, { exact: false }).first())
        .toBeInTheDocument()
    )
  );
});

it("keeps a slot's component in the panel after it is wrapped in a group", async () => {
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 600,
    kitId: null,
    sections: cleanPageSections([
      {
        anchor: "a",
        heading: "A",
        id: "a",
        placement: "section",
        slot: { elements: [{ id: "b1", kind: "button", text: "Book a call" }] },
      },
    ]),
    version: 1,
    width: 900,
  });
  await page.getByRole("button", { exact: true, name: "Group" }).click();
  // Slot items start folded: open the new group to see what it holds.
  await expect
    .poll(() =>
      document.querySelector<HTMLButtonElement>(
        'section.review-concepts__element[aria-label="group"] button[aria-expanded="false"]'
      )
    )
    .not.toBeNull();
  await act(() =>
    document
      .querySelector<HTMLButtonElement>(
        'section.review-concepts__element[aria-label="group"] button[aria-expanded="false"]'
      )
      ?.click()
  );
  await expect
    .poll(() =>
      [...document.querySelectorAll("section.review-concepts__element")].map(
        (s) => s.getAttribute("aria-label")
      )
    )
    .toEqual(["group", "button"]);
  expect(
    latest?.sections?.[0]?.slot?.elements[0]?.group?.elements[0]?.text
  ).toBe("Book a call");
});
