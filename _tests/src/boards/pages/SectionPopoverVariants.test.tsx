import "../../../../src/index.css";
import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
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

const panel = () =>
  document.querySelector<HTMLElement>('.section-popover[role="dialog"]');

it("steps up from a button to its card, and links the button to a kit variant", async () => {
  await page.viewport(1440, 1000);
  const button = {
    ...createConceptElement("button"),
    id: "cta",
    text: "Book a call",
  };
  const card = {
    ...createConceptElement("card"),
    id: "mission",
    slots: { body: { elements: [button] } },
    text: "Mission\nWhat we do",
  };
  await mount({
    boxes: {},
    concept: { ...createConcept(), elements: [] },
    height: 400,
    kitId: kit.id,
    route: { description: "", home: true, slug: "home", title: "Home" },
    sections: [
      {
        anchor: "about",
        body: "",
        eyebrow: "",
        heading: "About",
        href: "",
        id: "about",
        linkLabel: "",
        placement: "section",
        slot: { elements: [card] },
      },
    ],
    version: 1,
    width: 900,
  });
  const drawn = host.querySelector<HTMLElement>('[data-element-id="cta"]');
  if (!drawn) {
    throw new Error("No button on the canvas");
  }
  drawn.scrollIntoView();
  const box = drawn.getBoundingClientRect();
  const target = drawn.querySelector("button") ?? drawn;
  await act(() => {
    target.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        button: 0,
        clientX: box.left + 5,
        clientY: box.top + 5,
      })
    );
  });
  expect(panel()?.getAttribute("aria-label")).toBe("Book a call properties");
  // The button's variant: pick the kit's Primary.
  await userEvent.click(
    panel()?.querySelector('[aria-label="button style"]') as HTMLElement
  );
  await userEvent.click(page.getByRole("option", { name: "Primary" }));
  const saved =
    latest?.sections?.[0]?.slot?.elements[0]?.slots?.body?.elements[0];
  expect(saved?.styleId).toBe("primary");
  // Up to the card that holds it.
  await userEvent.click(
    [...(panel()?.querySelectorAll("button") ?? [])].find((b) =>
      b.textContent?.includes("Select parent")
    ) as HTMLElement
  );
  expect(panel()?.getAttribute("aria-label")).toBe("Mission properties");
});
