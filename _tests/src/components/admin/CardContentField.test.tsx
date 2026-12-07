import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { BoxGroup } from "../../../../src/components/admin/ConceptBoxFields";

/** A card's Content shows even when its kit locks radius and padding. */

const draw = (showContentAlign: boolean) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const onChange = vi.fn();
  act(() =>
    root.render(
      <BoxGroup
        element={createConceptElement("card")}
        onChange={onChange}
        showContentAlign={showContentAlign}
        showFullHeight={false}
        showPaddingX={false}
        showPaddingY={false}
        showRadius={false}
      />
    )
  );
  const select = host.querySelector('[aria-label="Card content"]');
  return {
    done: () => {
      act(() => root.unmount());
      host.remove();
    },
    onChange,
    select,
  };
};

it("shows Content on a card whose box is otherwise locked", () => {
  const { done, select } = draw(true);
  expect(select).not.toBeNull();
  expect(select?.textContent).toContain("Top");
  done();
});

it("hides Content when the kit locks it", () => {
  const { done, select } = draw(false);
  expect(select).toBeNull();
  done();
});
