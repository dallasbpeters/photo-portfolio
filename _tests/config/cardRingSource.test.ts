import { expect, it } from "vitest";
import { cardRingCssOf } from "../../config/cardRingSource";
import { componentSource } from "../../config/componentSource";
import { cleanElement } from "../../config/reviewConcept";

/** A card's ring, in the kit's CSS: what the kit editor shows, apps get. */

const RING = {
  colors: ["#0b1112", "#102746", "#9d2d24"],
  show: "hover" as const,
  spin: 11.5,
  width: 2,
};

it("draws nothing for a card with no ring", () => {
  expect(cardRingCssOf(undefined)).toBe("");
});

it("draws a hover ring that turns, still for reduced motion", () => {
  const css = cardRingCssOf(RING);
  expect(css).toContain(
    "conic-gradient(from var(--card-ring-angle, 0deg), #0b1112, #102746, #9d2d24, #0b1112)"
  );
  expect(css).toContain("opacity: 0;");
  expect(css).toContain(
    "&:hover::before, &:focus-within::before { opacity: 1; }"
  );
  expect(css).toContain("animation: card-ring-turn 11.5s linear infinite;");
  expect(css).toContain("prefers-reduced-motion");
});

it("puts the ring in a plain card's exported CSS, under its class", () => {
  const card = cleanElement({
    cardLook: { ring: RING },
    kind: "card",
    text: "Plain\nA basic card",
  });
  const { css } = componentSource(card, "Plain");
  expect(css).toContain(".card-plain:hover::before");
  expect(css).toContain("@keyframes card-ring-turn");
  expect(css).not.toContain("@keyframes .card");
});
