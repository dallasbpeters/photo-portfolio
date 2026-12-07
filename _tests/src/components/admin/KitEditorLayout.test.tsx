import "../../../../src/index.css";
import "../../../../src/components/admin/ReviewConceptsEditor.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { page } from "vitest/browser";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { cleanElement } from "../../../../config/reviewConcept.js";
import { ConfirmProvider } from "../../../../src/components/admin/ConfirmProvider";
import { ReviewConceptElementFields } from "../../../../src/components/admin/ReviewConceptElementFields";

it("lays a kit component's fields out in even columns, each group whole", async () => {
  await page.viewport(1400, 1400);
  const host = document.createElement("div");
  host.className = "brand-kit-components__body";
  host.style.width = "1200px";
  document.body.append(host);
  const root = createRoot(host);
  const card = cleanElement({
    ...createConceptElement("card"),
    text: "Card title\nBody content here.",
  });
  await act(async () => {
    root.render(
      <ConfirmProvider>
        <ReviewConceptElementFields
          element={card}
          lookOnly
          onChange={() => undefined}
        />
      </ConfirmProvider>
    );
    await Promise.resolve();
  });
  const groups = [
    ...host.querySelectorAll<HTMLElement>(
      ".review-concepts__element-body > .review-concepts__group"
    ),
  ];
  expect(groups.length).toBeGreaterThan(4);
  // Even columns: every group is one of a few widths, not each its own.
  const widths = new Set(
    groups.map((g) => Math.round(g.getBoundingClientRect().width))
  );
  expect(widths.size).toBe(1);
  act(() => root.unmount());
  host.remove();
});
