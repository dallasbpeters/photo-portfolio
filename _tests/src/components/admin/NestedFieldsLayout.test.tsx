import "../../../../src/index.css";
import "../../../../src/boards/pages/SectionPopover.css";
import "../../../../src/components/admin/ReviewConceptsEditor.css";
import "../../../../src/boards/pages/PageInspector.css";
import "../../../../src/boards/pages/PageCanvasEditor.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import type { BrandKitDoc } from "../../../../config/brandKit.js";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { cleanElement } from "../../../../config/reviewConcept.js";
import { ReviewConceptElementFields } from "../../../../src/components/admin/ReviewConceptElementFields";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

it("keeps a Text in a card's body at the panel's full width", () => {
  const builder = document.createElement("div");
  builder.className = "page-builder";
  const host = document.createElement("div");
  host.className = "panel-surface page-builder__inspector section-popover";
  host.style.position = "static";
  builder.append(host);
  document.body.append(builder);
  const card = cleanElement({
    ...createConceptElement("card"),
    slots: {
      body: {
        elements: [{ ...createConceptElement("text"), text: "Hello there" }],
      },
    },
  });
  const root = createRoot(host);
  act(() =>
    root.render(
      <ReviewConceptElementFields
        element={card}
        initiallyOpen
        onChange={() => undefined}
        showAllProps
      />
    )
  );
  // Open the Text in the body.
  for (const button of host.querySelectorAll<HTMLButtonElement>(
    "button[aria-expanded='false']"
  )) {
    if (button.textContent?.includes("text")) {
      act(() => button.click());
    }
  }
  const item = [
    ...host.querySelectorAll<HTMLElement>("section.review-concepts__element"),
  ].pop() as HTMLElement;
  const columns = getComputedStyle(item).gridTemplateColumns.split(" ");
  expect(columns).toHaveLength(1);
  const typeface = [...item.querySelectorAll<HTMLElement>("span")].find(
    (span) => span.textContent === "Typeface"
  )?.parentElement as HTMLElement;
  // Paired with Size on one row, its name above it: half the panel, not a
  // sliver beside a long name.
  expect(typeface.getBoundingClientRect().width).toBeGreaterThan(120);
  act(() => root.unmount());
  builder.remove();
});

it("keeps a card's own fields in one full-width column in the floating panel", () => {
  const builder = document.createElement("div");
  builder.className = "page-builder";
  const host = document.createElement("div");
  host.className = "panel-surface page-builder__inspector section-popover";
  host.style.position = "static";
  builder.append(host);
  document.body.append(builder);
  const card = cleanElement({
    ...createConceptElement("card"),
    text: "Summary\nWords",
  });
  const root = createRoot(host);
  act(() =>
    root.render(
      <ReviewConceptElementFields
        // A kit with a Text component adds the wide "Text component" field.
        brandDoc={
          {
            componentStyles: [
              {
                ...createConceptElement("text"),
                id: "body-text",
                name: "Body",
              },
            ],
          } as unknown as BrandKitDoc
        }
        element={card}
        initiallyOpen
        onChange={() => undefined}
        showAllProps
      />
    )
  );
  const body = host.querySelector(".review-concepts__element-body");
  expect(
    getComputedStyle(body as Element).gridTemplateColumns.split(" ")
  ).toHaveLength(1);
  for (const group of host.querySelectorAll(
    ".review-concepts__element-body > .review-concepts__group"
  )) {
    expect(group.getBoundingClientRect().width).toBeGreaterThan(200);
  }
  act(() => root.unmount());
  builder.remove();
});
