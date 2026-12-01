import "../../../../src/index.css";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import type { ReviewConceptElement } from "../../../../config/reviewConcept.js";
import { PageLayoutItemFields } from "../../../../src/boards/pages/PageLayoutItemFields";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const box = (text: string): ReviewConceptElement => ({
  ...createConceptElement("text"),
  id: text,
  text,
});

function Row() {
  const [children, setChildren] = useState([box("A"), box("B")]);
  const [first, second] = children as [
    ReviewConceptElement,
    ReviewConceptElement,
  ];
  return (
    <>
      <PageLayoutItemFields
        element={first}
        onChange={(layoutItem) =>
          setChildren([{ ...first, layoutItem }, second])
        }
      />
      <div style={{ width: 600 }}>
        <ReviewConceptElementView
          element={{
            ...createConceptElement("group"),
            group: { elements: children, gap: 0, layout: "row" },
          }}
        />
      </div>
    </>
  );
}

it("sizes a layer in a stack as Fixed, Fill or a percent, and pins it", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(() => root.render(<Row />));
    const frame = () =>
      host.querySelector<HTMLElement>('.concept-flex-item[data-kind="text"]');
    const width = () => frame()?.getBoundingClientRect().width;

    await page.getByRole("combobox", { name: "Width" }).click();
    await page.getByRole("option", { exact: true, name: "Fixed" }).click();
    await userEvent.fill(page.getByLabelText("Width px"), "240");
    await expect.poll(width).toBe(240);

    await page.getByRole("combobox", { name: "Width" }).click();
    await page.getByRole("option", { exact: true, name: "Relative %" }).click();
    await userEvent.fill(page.getByLabelText("Width %"), "25");
    await expect.poll(width).toBe(150);

    // Fill takes the room the other layer leaves.
    await page.getByRole("combobox", { name: "Width" }).click();
    await page.getByRole("option", { exact: true, name: "Fill" }).click();
    const other = host
      .querySelectorAll(".concept-group__items > *")[1]
      ?.getBoundingClientRect().width;
    await expect.poll(width).toBeCloseTo(600 - (other ?? 0), 0);

    await page.getByRole("combobox", { name: "Position" }).click();
    await page
      .getByRole("option", { exact: true, name: "Absolute in group" })
      .click();
    await userEvent.fill(page.getByLabelText("Top", { exact: true }), "30");
    const group = host.querySelector(".concept-group")?.getBoundingClientRect();
    await expect
      .poll(
        () => (frame()?.getBoundingClientRect().top ?? 0) - (group?.top ?? 0)
      )
      .toBe(30);
  } finally {
    await act(() => root.unmount());
    host.remove();
  }
});
