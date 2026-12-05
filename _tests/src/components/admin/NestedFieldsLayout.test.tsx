import "../../../../src/index.css";
import "../../../../src/boards/pages/SectionPopover.css";
import "../../../../src/components/admin/ReviewConceptsEditor.css";
import "../../../../src/boards/pages/PageInspector.css";
import "../../../../src/boards/pages/PageCanvasEditor.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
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
  expect(typeface.getBoundingClientRect().width).toBeGreaterThan(200);
  act(() => root.unmount());
  builder.remove();
});
