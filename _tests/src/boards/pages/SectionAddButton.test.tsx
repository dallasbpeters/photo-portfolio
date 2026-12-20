import "../../../../src/index.css";
import { act } from "react";
import { afterEach, expect, it } from "vitest";
import { page } from "vitest/browser";
import { createConcept } from "../../../../config/conceptDefaults.js";
import {
  cleanup,
  host,
  latest,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

afterEach(async () => {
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

/** The FAQ design in the "+" menu, and the selected section's panel. */
const FAQ = /^FAQ/;
const PROPERTIES = /properties$/;

const frame = () => new Promise((done) => requestAnimationFrame(done));

it("adds a section right after the one under the pointer, from its +", async () => {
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
  const first = host.querySelector<HTMLElement>(".site-section#mission");
  const workspace = host.querySelector(".page-builder__workspace");
  if (!(first && workspace)) {
    throw new Error("No section on the canvas");
  }
  first.scrollIntoView();
  const box = first.getBoundingClientRect();
  await act(async () => {
    first.dispatchEvent(
      new PointerEvent("pointermove", {
        bubbles: true,
        clientX: box.left + 40,
        clientY: box.top + 20,
      })
    );
    await frame();
  });
  expect(first.hasAttribute("data-section-hover")).toBe(true);
  await page
    .getByRole("button", { name: "Add a section after this one" })
    .click();
  await page.getByRole("menuitem", { name: FAQ }).first().click();
  expect(latest?.sections?.map((s) => s.id).at(0)).toBe("mission");
  expect(latest?.sections?.at(2)?.id).toBe("pretext");
  expect(latest?.sections).toHaveLength(3);
  // The new one is selected, its settings in the right panel.
  await expect
    .element(page.getByRole("region", { name: PROPERTIES }))
    .toBeInTheDocument();
});

it("duplicates, moves and removes the selected section from the keyboard", async () => {
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 400,
    kitId: null,
    route: { description: "", home: true, slug: "home", title: "Home" },
    sections: [section("mission", "Mission"), section("pretext", "Pretext")],
    version: 1,
    width: 900,
  });
  // The first section is picked (pageCanvasTestHarness).
  const builder = host.querySelector<HTMLElement>(".page-builder");
  const key = (init: KeyboardEventInit) =>
    act(() => {
      builder?.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, ...init })
      );
    });
  await key({ code: "KeyD", key: "d", metaKey: true });
  expect(latest?.sections?.map((s) => s.anchor)).toEqual([
    "mission",
    "mission-2",
    "pretext",
  ]);
  await key({ altKey: true, code: "ArrowDown", key: "ArrowDown" });
  expect(latest?.sections?.map((s) => s.anchor)).toEqual([
    "mission",
    "pretext",
    "mission-2",
  ]);
  await key({ code: "Delete", key: "Delete" });
  expect(latest?.sections?.map((s) => s.anchor)).toEqual([
    "mission",
    "pretext",
  ]);
});
