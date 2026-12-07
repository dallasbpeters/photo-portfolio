import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import {
  BoxGroup,
  SlotLayoutContext,
} from "../../../../src/components/admin/ConceptBoxFields";

const offers = async (layout: "column" | "grid" | null) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <SlotLayoutContext.Provider value={layout}>
        <BoxGroup
          element={createConceptElement("card")}
          onChange={() => undefined}
        />
      </SlotLayoutContext.Provider>
    );
    await Promise.resolve();
  });
  const has = Boolean(host.textContent?.includes("Full height"));
  act(() => root.unmount());
  host.remove();
  return has;
};

it("offers Full height only where it can fill something: not in a column", async () => {
  expect(await offers("grid")).toBe(true);
  expect(await offers(null)).toBe(true);
  expect(await offers("column")).toBe(false);
});
