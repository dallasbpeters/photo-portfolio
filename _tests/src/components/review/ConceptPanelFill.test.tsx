import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { cleanElement } from "../../../../config/reviewConcept.js";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";

const WIDTH = 800;

it("stretches a group in a panel's body, and the cards and bars in it, to the panel's width", async () => {
  const host = document.createElement("div");
  host.style.width = `${WIDTH}px`;
  document.body.append(host);
  const group = {
    ...createConceptElement("group"),
    group: {
      elements: [
        createConceptElement("card"),
        createConceptElement("progress"),
      ],
      layout: "column",
    },
  };
  const panel = cleanElement({
    ...createConceptElement("panel"),
    slots: { body: { elements: [group] } },
    text: "Round 1 Details",
  });
  const root = createRoot(host);
  await act(async () => {
    root.render(<ReviewConceptElementView element={panel} />);
    await Promise.resolve();
  });
  const width = (selector: string) =>
    host.querySelector(selector)?.getBoundingClientRect().width ?? 0;
  const body = width('.concept-slot[data-slot="body"]');
  expect(body).toBeGreaterThan(WIDTH / 2);
  expect(width(".concept-group")).toBeCloseTo(body, 0);
  expect(width(".review-concepts__card-preview")).toBeCloseTo(body, 0);
  expect(width(".concept-progress")).toBeCloseTo(body, 0);
  act(() => root.unmount());
  host.remove();
});
