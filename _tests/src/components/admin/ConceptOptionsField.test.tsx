import "../../../../src/index.css";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import type { ReviewConceptElement } from "../../../../config/reviewConcept.js";
import { ConceptOptionsField } from "../../../../src/components/admin/ConceptOptionsField";

/** Tabs are a list of rows, like a button group's buttons, not one line. */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let latest: string[] = [];
afterEach(() => {
  latest = [];
});

function Harness() {
  const [element, setElement] = useState<ReviewConceptElement>({
    ...createConceptElement("tabs"),
    options: ["All"],
  });
  return (
    <ConceptOptionsField
      element={element}
      onChange={(options) => {
        latest = options;
        setElement({ ...element, options });
      }}
    />
  );
}

it("takes spaces and commas, and adds, moves and removes tabs", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(() => root.render(<Harness />));
  await page.getByRole("button", { name: "Add tab" }).click();
  expect(latest).toEqual(["All", "Tab 2"]);
  const second = page.getByRole("textbox", { name: "Tab 2" });
  await userEvent.clear(second);
  await userEvent.type(second, "Read deeply, then post");
  expect(latest).toEqual(["All", "Read deeply, then post"]);
  await expect.element(second).toHaveValue("Read deeply, then post");
  await page.getByRole("button", { name: "Move tab 2 up" }).click();
  expect(latest).toEqual(["Read deeply, then post", "All"]);
  await page.getByRole("button", { name: "Remove tab 2" }).click();
  expect(latest).toEqual(["Read deeply, then post"]);
  await act(() => root.unmount());
  host.remove();
});
