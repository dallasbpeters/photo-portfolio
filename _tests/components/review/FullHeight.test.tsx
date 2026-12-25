import "../../../index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { Slot } from "../../../components/review/ConceptSlotsView";
import { ReviewConceptElementView } from "../../../components/review/ReviewConceptElementView";
import { createConceptElement } from "../../../config/conceptDefaults.js";

it("makes full-height cards in a row as tall as the tallest", async () => {
  const host = document.createElement("div");
  host.style.width = "900px";
  document.body.append(host);
  const root = createRoot(host);
  const card = (id: string, text: string) => ({
    ...createConceptElement("card"),
    fullHeight: true,
    id,
    text,
  });
  await act(async () => {
    root.render(
      <Slot
        draw={(el) => <ReviewConceptElementView element={el} key={el.id} />}
        name="body"
        slot={{
          align: "stretch",
          columns: 3,
          elements: [
            card("a", "Short"),
            card("b", "Tall\nA body\nthat runs\nover several\nlines of words"),
            card("c", "Short"),
          ],
          layout: "grid",
        }}
      />
    );
    await Promise.resolve();
  });
  const cards = [
    ...host.querySelectorAll<HTMLElement>(".review-concepts__card-preview"),
  ];
  const heights = cards.map((c) =>
    Math.round(c.getBoundingClientRect().height)
  );
  expect(new Set(heights).size).toBe(1);
  act(() => root.unmount());
  host.remove();
});
