import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { ReviewConceptElementFields } from "../../../../src/components/admin/ReviewConceptElementFields";

/**
 * A copy of a kit panel writes its own header words, even when the kit
 * lets it change nothing else: "Untitled" could not be cleared before.
 */
it("shows a linked panel's header text field", () => {
  const panel = {
    ...createConceptElement("panel"),
    styleId: "nav",
    text: "Untitled",
  };
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const onChange = vi.fn();
  act(() =>
    root.render(
      <ReviewConceptElementFields
        element={panel}
        initiallyOpen
        onChange={onChange}
        styles={[
          {
            id: "nav",
            kind: "panel",
            look: {},
            name: "Side nav",
            overridableProps: [],
          },
        ]}
      />
    )
  );
  const field = host.querySelector<HTMLInputElement>(
    'input[aria-label="Header text"]'
  );
  expect(field?.value).toBe("Untitled");
  act(() => root.unmount());
  host.remove();
});
