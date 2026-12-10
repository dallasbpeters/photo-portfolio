import "../../../../src/index.css";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import type { ConceptSlot } from "../../../../config/conceptSlots.js";
import { SlotFields } from "../../../../src/components/admin/ConceptSlotFields";
import "../../../../src/components/admin/ReviewConceptsEditor.css";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";

/** The button that opens a slot's layout (SlotLayoutPopover). */
const LAYOUT_BUTTON = /layout:/;

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const tile = (text: string) => ({ ...createConceptElement("text"), text });

function Group() {
  const [slot, setSlot] = useState<ConceptSlot>({
    elements: ["A", "B", "C", "D"].map(tile),
    layout: "grid",
  });
  return (
    <>
      <SlotFields
        depth={0}
        group
        label="Group"
        onChange={setSlot}
        slot={slot}
      />
      <div style={{ width: 600 }}>
        <ReviewConceptElementView
          element={{ ...createConceptElement("group"), group: slot }}
        />
      </div>
    </>
  );
}

it("sets grid tracks, per-side padding, distribution and clip on a group", async () => {
  const host = document.createElement("div");
  host.className = "review-concepts__element";
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(() => root.render(<Group />));
    const group = () => host.querySelector<HTMLElement>(".concept-group");
    const items = () =>
      host.querySelector<HTMLElement>(".concept-group__items");

    // The layout's settings open from its button (SlotLayoutPopover).
    await page.getByRole("button", { name: LAYOUT_BUTTON }).click();
    // Columns at least 250px wide: two fit in 600px.
    await page
      .getByRole("group", { name: "Columns by" })
      .getByRole("button", { name: "As many as fit" })
      .click();
    await userEvent.fill(page.getByLabelText("Least column width"), "250");
    await expect
      .poll(
        () =>
          getComputedStyle(items() as HTMLElement).gridTemplateColumns.split(
            " "
          ).length
      )
      .toBe(2);
    expect(
      page.getByRole("group", { name: "Column count" }).query()
    ).toBeNull();

    await userEvent.fill(page.getByLabelText("Row height (0: fits)"), "90");
    await userEvent.fill(page.getByLabelText("Row gap"), "30");
    const style = getComputedStyle(items() as HTMLElement);
    expect(style.gridAutoRows).toBe("90px");
    expect(style.rowGap).toBe("30px");

    await act(() => page.getByLabelText("Padding per side").click());
    await userEvent.fill(page.getByLabelText("Padding left"), "48");
    expect(getComputedStyle(group() as HTMLElement).paddingLeft).toBe("48px");
    expect(getComputedStyle(group() as HTMLElement).paddingTop).toBe("0px");

    await act(() => page.getByLabelText("Clip content").click());
    expect(getComputedStyle(group() as HTMLElement).overflow).toBe("hidden");

    // A row shares out its free room evenly.
    await page.getByRole("combobox", { name: "Group layout" }).click();
    await page.getByRole("option", { exact: true, name: "Row" }).click();
    await page.getByRole("combobox", { name: "Group distribute" }).click();
    await page
      .getByRole("option", { exact: true, name: "Space evenly" })
      .click();
    expect(getComputedStyle(items() as HTMLElement).justifyContent).toBe(
      "space-evenly"
    );
  } finally {
    await act(() => root.unmount());
    host.remove();
  }
});
