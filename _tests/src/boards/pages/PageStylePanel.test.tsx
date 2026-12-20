import "../../../../src/index.css";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { BrandKitDoc } from "../../../../config/brandKit.js";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import type { ReviewConceptElement } from "../../../../config/reviewConcept.js";
import { PageStylePanel } from "../../../../src/boards/pages/PageStylePanel";
import { kit } from "../../../../src/boards/pages/pageCanvasTestHarness";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let latest: ReviewConceptElement | null = null;

function Panel({ start }: { start: ReviewConceptElement }) {
  const [element, setElement] = useState(start);
  const grid = {
    ...createConceptElement("group"),
    group: { columns: 3, elements: [element], layout: "grid" as const },
    id: "grid",
  } as ReviewConceptElement;
  return (
    <div className="page-builder" data-surface="board">
      <PageStylePanel
        element={element}
        layers={[grid]}
        onChange={(patch) =>
          setElement((was) => {
            latest = { ...was, ...patch };
            return latest;
          })
        }
      />
    </div>
  );
}

it("sets a group's layout, padding and size, and marks what is set", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const group = {
    ...createConceptElement("group"),
    group: { elements: [], gap: 12, layout: "column" as const },
    id: "box",
  } as ReviewConceptElement;
  await act(() => root.render(<Panel start={group} />));
  // A stack with a gap: its Type and Gap are marked as set.
  const type = page.getByText("Type", { exact: true }).first();
  await expect.element(type).toHaveAttribute("data-set");
  await page.getByRole("button", { name: "Across" }).click();
  expect(latest?.group?.layout).toBe("row");
  await page.getByRole("button", { exact: true, name: "Block" }).click();
  expect(latest?.group).toMatchObject({ gap: 0, layout: "column" });
  await expect.element(type).not.toHaveAttribute("data-set");
  await userEvent.fill(page.getByLabelText("Padding left"), "32");
  expect(latest?.group?.paddingLeft).toBe(32);
  await page.getByRole("button", { exact: true, name: "Fill" }).first().click();
  expect(latest?.layoutItem?.width).toEqual({ mode: "fill" });
  // In a grid of three: span every column.
  await page.getByRole("button", { exact: true, name: "All" }).click();
  expect(latest?.gridPlacement?.columnSpan).toBe(3);
  await act(() => root.unmount());
  host.remove();
});

it("shows a group's across and down padding on each side, and keeps the rest when one changes", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const group = {
    ...createConceptElement("group"),
    group: { elements: [], paddingX: 20, paddingY: 10 },
    id: "padded",
  } as ReviewConceptElement;
  await act(() => root.render(<Panel start={group} />));
  await expect.element(page.getByLabelText("Padding top")).toHaveValue(10);
  await expect.element(page.getByLabelText("Padding right")).toHaveValue(20);
  await userEvent.fill(page.getByLabelText("Padding left"), "48");
  expect(latest?.group).toMatchObject({
    paddingBottom: 10,
    paddingLeft: 48,
    paddingRight: 20,
    paddingTop: 10,
  });
  await act(() => root.unmount());
  host.remove();
});

it("places an item in its grid by column, and sets a grid's own columns", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  // A grid as pasted HTML makes it: as many columns as fit a least width.
  const grid = {
    ...createConceptElement("group"),
    group: {
      columnMin: 300,
      columns: 3,
      elements: [],
      layout: "grid" as const,
    },
    id: "inner",
  } as ReviewConceptElement;
  await act(() => root.render(<Panel start={grid} />));
  // The count typed wins over the least width, which is cleared.
  await userEvent.fill(page.getByLabelText("Columns", { exact: true }), "4");
  expect(latest?.group).toMatchObject({ columnMin: 0, columns: 4 });
  const widths = page.getByLabelText("Column widths");
  await userEvent.fill(widths, "2fr 1fr");
  await userEvent.tab();
  expect(latest?.group?.columnWidths).toBe("2fr 1fr");
  // In the grid of three around it: across two columns, from the second.
  await userEvent.fill(page.getByLabelText("Columns spanned"), "2");
  await userEvent.fill(page.getByLabelText("Start column"), "2");
  expect(latest?.gridPlacement).toMatchObject({ column: 2, columnSpan: 2 });
  await act(() => root.unmount());
  host.remove();
});

it("offers the page's brand colours as variables, and keeps a colour tied to one", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const words = {
    ...createConceptElement("text"),
    id: "words",
    text: "Hello",
  } as ReviewConceptElement;
  function Branded() {
    const [element, setElement] = useState(words);
    return (
      <div className="page-builder" data-surface="board">
        <PageStylePanel
          brandDoc={kit.resolvedDoc as unknown as BrandKitDoc}
          element={element}
          layers={[]}
          look
          onChange={(patch) =>
            setElement((was) => {
              latest = { ...was, ...patch };
              return latest;
            })
          }
        />
      </div>
    );
  }
  await act(() => root.render(<Branded />));
  await page.getByRole("button", { name: "Text colour" }).click();
  // The kit's Harbor, by name, among the picker's swatches.
  const harbor = [...document.querySelectorAll<HTMLElement>("[title]")].find(
    (el) => el.title.startsWith("Harbor") && el.tagName === "BUTTON"
  );
  expect(harbor).toBeTruthy();
  await act(() => harbor?.click());
  // Saved as the kit's variable, not a loose hex: it follows the kit.
  expect(latest?.color).not.toBe("#114477");
  expect(latest?.color).toContain("#114477");
  await expect.element(page.getByText("Harbor · Accent")).toBeInTheDocument();
  await act(() => root.unmount());
  host.remove();
});
