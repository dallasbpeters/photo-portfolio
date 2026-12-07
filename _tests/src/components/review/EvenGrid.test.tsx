import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { Slot } from "../../../../src/components/review/ConceptSlotsView";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";

it("lays six cards out in two full rows of three where four would fit", async () => {
  const host = document.createElement("div");
  host.style.width = "1200px";
  document.body.append(host);
  const root = createRoot(host);
  const cards = Array.from({ length: 6 }, (_, i) => ({
    ...createConceptElement("card"),
    id: `c${i}`,
    text: `Card ${i}`,
  }));
  await act(async () => {
    root.render(
      <Slot
        draw={(el) => <ReviewConceptElementView element={el} key={el.id} />}
        name="body"
        slot={{ columnMin: 220, elements: cards, gap: 16, layout: "grid" }}
      />
    );
    await Promise.resolve();
  });
  const tops = [
    ...host.querySelectorAll<HTMLElement>(".review-concepts__card-preview"),
  ].map((c) => Math.round(c.getBoundingClientRect().top));
  expect(new Set(tops).size).toBe(2);
  expect(tops.filter((t) => t === tops[0])).toHaveLength(3);
  act(() => root.unmount());
  host.remove();
});
