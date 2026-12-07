import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { cleanCardLook } from "../../../../config/cardLook.js";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { cleanElement } from "../../../../config/reviewConcept.js";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";

/** A card's corner circle: under the pointer it grows to fill the card. */

const PIXEL =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";

const LIME = "rgb(199, 241, 157)";

it("keeps a sound corner circle and drops one with no color", () => {
  expect(
    cleanCardLook({ expand: { color: "#c7f19d", corner: "sideways" } })?.expand
  ).toEqual({
    color: "#c7f19d",
    corner: "top-right",
    icon: "#111111",
    size: 52,
  });
  expect(cleanCardLook({ expand: { corner: "top-left" } })).toBeUndefined();
});

it("grows the circle to fill the card under the pointer", async () => {
  await page.viewport(800, 600);
  const host = document.createElement("div");
  host.style.cssText = "width:360px;padding:24px";
  document.body.append(host);
  const root = createRoot(host);
  const card = cleanElement({
    ...createConceptElement("card"),
    cardLook: {
      expand: { color: "#c7f19d", corner: "top-right", ink: "#0f1f10" },
      media: { dim: 30, placement: "background", url: PIXEL },
    },
    text: "Card title\nCard subtitle",
  });
  await act(async () => {
    root.render(<ReviewConceptElementView element={card} />);
    await Promise.resolve();
  });
  const article = host.querySelector<HTMLElement>(
    ".review-concepts__card-preview"
  );
  const circle = host.querySelector<HTMLElement>(".card-expand__circle");
  if (!(article && circle)) {
    throw new Error("The card or its circle did not draw");
  }
  expect(article.dataset.expand).toBe("ink");
  expect(getComputedStyle(article).overflow).toBe("hidden");
  // In its corner, inside the card's border and padding, where its words start.
  const box = article.getBoundingClientRect();
  const dot = circle.getBoundingClientRect();
  expect(Math.round(dot.width)).toBe(52);
  expect(Math.round(box.right - dot.right)).toBe(
    card.paddingX + article.clientLeft
  );
  expect(Math.round(dot.top - box.top)).toBe(card.paddingY + article.clientTop);
  expect(getComputedStyle(circle).backgroundColor).toBe(LIME);

  await userEvent.hover(article);
  await new Promise((r) => setTimeout(r, 700));
  expect(getComputedStyle(circle).scale).toBe("40");
  const grown = circle.getBoundingClientRect();
  // Every corner of the card is inside the circle now.
  const cx = grown.left + grown.width / 2;
  const cy = grown.top + grown.height / 2;
  const radius = grown.width / 2;
  for (const [x, y] of [
    [box.left, box.top],
    [box.right, box.top],
    [box.left, box.bottom],
    [box.right, box.bottom],
  ]) {
    expect(Math.hypot((x ?? 0) - cx, (y ?? 0) - cy)).toBeLessThan(radius);
  }
  const title = article.querySelector("strong");
  expect(getComputedStyle(title as HTMLElement).color).toBe("rgb(15, 31, 16)");
  act(() => root.unmount());
  host.remove();
});
