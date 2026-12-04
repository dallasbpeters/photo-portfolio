import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import {
  createConcept,
  createConceptElement,
} from "../../../../config/conceptDefaults";
import type { PageDesign } from "../../../../config/pageDesign";
import { PageDesignView } from "../../../../src/boards/pages/PageDesignView";

it("grows the page when its content wraps past the page's height, so it can scroll to all of it", async () => {
  const card = {
    ...createConceptElement("card"),
    text: `Long card\n${"A sentence of detail that wraps across many lines. ".repeat(40)}`,
  };
  const design: PageDesign = {
    boxes: { [card.id]: { height: 40, width: 300, x: 16, y: 260 } },
    concept: { ...createConcept(), elements: [card] },
    height: 320,
    kitId: null,
    version: 1,
    width: 400,
  };
  const host = document.createElement("div");
  host.style.width = "400px";
  document.body.append(host);
  const root = createRoot(host);
  await act(() =>
    root.render(<PageDesignView page={design} stepIndex={0} zoom={1} />)
  );
  await act(() => new Promise((done) => requestAnimationFrame(done)));
  const viewport = host.querySelector<HTMLElement>(".page-design__viewport");
  const component = host.querySelector(".page-design__component");
  const bottom = component?.getBoundingClientRect().bottom ?? 0;
  const top = viewport?.getBoundingClientRect().top ?? 0;
  expect(bottom - top).toBeGreaterThan(design.height);
  expect(viewport?.offsetHeight).toBeGreaterThanOrEqual(bottom - top - 1);
  await act(() => root.unmount());
  host.remove();
});
