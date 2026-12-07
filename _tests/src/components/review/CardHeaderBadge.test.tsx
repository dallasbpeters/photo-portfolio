import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { cleanElement } from "../../../../config/reviewConcept.js";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";

/**
 * A card with a badge in its header and only body words: the badge on top,
 * the words under it across the card, not in a column beside the badge.
 */

const draw = async (header: boolean) => {
  const host = document.createElement("div");
  host.style.width = "600px";
  document.body.append(host);
  const root = createRoot(host);
  const badge = cleanElement({
    ...createConceptElement("badge"),
    text: "In Development",
  });
  const card = cleanElement({
    ...createConceptElement("card"),
    slots: header
      ? { header: { align: "start", elements: [badge], gap: 8, layout: "row" } }
      : {},
    text: "\nPretext is currently in development. We're offering early access to development partners in academia and industry.",
  });
  await act(async () => {
    root.render(<ReviewConceptElementView element={card} />);
    await Promise.resolve();
  });
  const article = host.querySelector<HTMLElement>(
    ".review-concepts__card-preview"
  );
  const words = article?.querySelector("p")?.getBoundingClientRect();
  const tag = article
    ?.querySelector('[data-slot="header"] .concept-slot__items')
    ?.getBoundingClientRect();
  return {
    article,
    done: () => {
      act(() => root.unmount());
      host.remove();
    },
    tag,
    words,
  };
};

it("puts the body words under a header badge, across the card", async () => {
  const { article, done, tag, words } = await draw(true);
  expect(tag && words).toBeTruthy();
  expect((words?.top ?? 0) >= (tag?.bottom ?? 0)).toBe(true);
  // Across the card, not a narrow column.
  expect(words?.width ?? 0).toBeGreaterThan((article?.clientWidth ?? 0) * 0.8);
  done();
});

it("keeps body words at the head of a card with no header items", async () => {
  const { article, done } = await draw(false);
  expect(
    article?.querySelector('[data-slot="header"] .review-concepts__card-text p')
  ).not.toBeNull();
  done();
});
