import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { ConceptElementList } from "../../../../src/components/admin/ConceptElementList";

/**
 * A text placed in a card's slot is styled right there, as on the page:
 * its size, weight, line height and the rest, not only its words.
 */

const LINE_HEIGHT = /Line height/i;

const labels = (host: HTMLElement) =>
  [...host.querySelectorAll("label, [aria-label]")].map(
    (el) => el.getAttribute("aria-label") ?? el.textContent ?? ""
  );

const draw = (styleId?: string) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const text = {
    ...createConceptElement("text"),
    text: "Heading",
    ...(styleId ? { styleId } : {}),
  };
  act(() =>
    root.render(
      <ConceptElementList
        depth={1}
        elements={[text]}
        initiallyOpen
        label="In the header"
        onChange={vi.fn()}
      />
    )
  );
  return {
    done: () => {
      act(() => root.unmount());
      host.remove();
    },
    host,
  };
};

it("shows every type control for an unlinked text in a slot", () => {
  const { done, host } = draw();
  const all = labels(host).join(" | ");
  expect(all).toContain("Size");
  expect(all).toContain("Weight");
  expect(all).toMatch(LINE_HEIGHT);
  done();
});

it("keeps a linked text to what its kit style allows", () => {
  const { done, host } = draw("kit-text");
  expect(labels(host).join(" | ")).not.toContain("Weight");
  done();
});
