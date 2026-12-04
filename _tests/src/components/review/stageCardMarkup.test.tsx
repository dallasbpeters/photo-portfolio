import { expect, it } from "vitest";
import { STAGE_MODULE_PATH } from "../../../../config/stageHeader.js";
import { stageCardMarkup } from "../../../../src/components/review/stageCardMarkup";

it("draws the components in a menu card's slot, in the slot's layout", () => {
  const cards = stageCardMarkup({
    name: "Stage header",
    props: {
      links: [
        {
          label: "Work",
          sectionSlot: {
            elements: [
              { id: "a", kind: "button", text: "First" },
              { id: "b", kind: "button", text: "Second" },
            ],
            layout: "row",
          },
        },
        { label: "About" },
      ],
    },
    url: `https://app.example.com${STAGE_MODULE_PATH}`,
  });
  const html = cards?.items[0] ?? "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  const items = doc.querySelector(".stage-card-slot .concept-slot__items");
  expect(items?.getAttribute("data-direction")).toBe("row");
  expect(items?.textContent).toContain("First");
  expect(items?.textContent).toContain("Second");
  expect(cards?.items[1]).toBe("");
});
