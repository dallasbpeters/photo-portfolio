import "../../../../src/index.css";
import { act } from "react";
import { afterEach, expect, it } from "vitest";
import { page } from "vitest/browser";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults.js";
import {
  cleanup,
  host,
  mount,
} from "../../../../src/boards/pages/pageCanvasTestHarness";

afterEach(async () => {
  await cleanup();
});

for (const kind of ["text", "button", "card", "none"] as const) {
  it(`fits every ${kind === "none" ? "page" : kind} control inside the sidebar`, async () => {
    await page.viewport(1440, 1000);
    const el =
      kind === "none" ? null : { ...createConceptElement(kind), text: "Hello" };
    await mount({
      boxes: el ? { [el.id]: { height: 80, width: 300, x: 40, y: 40 } } : {},
      concept: { ...createConcept(), elements: el ? [el] : [] },
      height: 600,
      kitId: null,
      route: { description: "", home: true, slug: "home", title: "Home" },
      sections: [
        {
          anchor: "hero",
          body: "Body",
          eyebrow: "",
          heading: "Hi",
          href: "",
          id: "h",
          linkLabel: "",
          placement: "hero",
        },
      ],
      version: 1,
      width: 900,
    });
    if (el) {
      const layers = [...host.querySelectorAll("button")].find((b) =>
        b.textContent?.startsWith("Layers")
      );
      await act(() => layers?.click());
      await act(() =>
        host.querySelector<HTMLElement>(`[data-layer-id="${el.id}"]`)?.click()
      );
    }
    const aside = host.querySelector<HTMLElement>(".page-builder__inspector");
    if (aside) {
      aside.style.maxHeight = "none";
      aside.style.overflow = "visible";
      aside.style.height = "auto";
      // No control reaches past the panel's edge.
      const over = [
        ...aside.querySelectorAll<HTMLElement>(
          "input,select,button,textarea,[role=combobox]"
        ),
      ]
        .filter(
          (n) =>
            n.getBoundingClientRect().right >
            aside.getBoundingClientRect().right + 1
        )
        .map(
          (n) =>
            `${n.tagName}:${n.getAttribute("aria-label") ?? n.textContent?.slice(0, 20)}`
        );
      expect(over).toEqual([]);
    }
  });
}
