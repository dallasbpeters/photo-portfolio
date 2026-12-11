import "../../../../../src/index.css";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { page } from "vitest/browser";
import type { PageCms } from "../../../../../config/cmsBinding.js";
import type { CmsCollection } from "../../../../../config/cmsModel.js";
import { createConceptElement } from "../../../../../config/conceptDefaults.js";
import type { ReviewConceptElement } from "../../../../../config/reviewConcept.js";
import { CmsPropSelects } from "../../../../../src/boards/pages/cms/CmsPropSelects";

/** Each card setting is set here by hand, or read from a field: one or the other. */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const source: CmsCollection = {
  fields: [{ id: "dim", name: "Darken Image", type: "number" }],
  id: "c",
  name: "Cards",
  slug: "cards",
};
let latest: ReviewConceptElement | null = null;

function Panel() {
  const [element, setElement] = useState<ReviewConceptElement>({
    ...createConceptElement("card"),
    cardLook: {
      media: { dim: 20, placement: "top", url: "https://x.test/a.png" },
    },
    id: "card",
  } as ReviewConceptElement);
  const [cms, setCms] = useState<PageCms | undefined>(undefined);
  return (
    <div className="page-builder" data-surface="board">
      <CmsPropSelects
        element={element}
        onElement={(next) => {
          latest = next;
          setElement(next);
        }}
        own={cms}
        setCms={setCms}
        source={source}
      />
    </div>
  );
}

const host = document.createElement("div");
const root = createRoot(host);
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
});

it("shows a Designed setting's own control, and only the field once connected", async () => {
  document.body.append(host);
  await act(() => root.render(<Panel />));
  // The Media group, folded while nothing in it reads a field.
  await page.getByText("Media from the CMS").click();
  const darken = page.getByLabelText("Media darken %", { exact: true });
  await expect.element(darken).toHaveValue(20);
  await darken.fill("45");
  await expect
    .poll(() => (latest?.cardLook?.media as { dim?: number } | undefined)?.dim)
    .toBe(45);
  // Read from a field: the hand control goes.
  await page.getByRole("combobox", { name: "Media darken % from" }).click();
  await page.getByRole("option", { name: "Darken Image" }).click();
  await expect
    .element(page.getByLabelText("Media darken %", { exact: true }))
    .not.toBeInTheDocument();
});
