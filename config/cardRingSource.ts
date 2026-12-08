import { type CardRing, cardRingCss } from "./cardLook.js";

/**
 * A card's ring (cardLook.ts), in the kit's exported CSS: the gradient round
 * its edge that the kit editor draws (CardLook.css), shown always or under
 * the pointer, turning when it has a speed. Without this the kit showed the
 * ring and every app using the kit drew a plain card.
 *
 * `&` is the card's class, as everywhere in componentSource.
 */
export const cardRingCssOf = (ring: CardRing | undefined): string => {
  if (!ring) {
    return "";
  }
  const w = `${ring.width}px`;
  const hover = ring.show === "hover";
  return `@property --card-ring-angle { syntax: "<angle>"; inherits: false; initial-value: 0deg; }
& { position: relative; isolation: isolate; border: ${w} solid transparent; }
&:hover { border-color: transparent; }
&::before { position: absolute; inset: -${w}; z-index: 1; padding: ${w}; pointer-events: none; content: ""; background: ${cardRingCss(ring)}; border-radius: inherit; mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); mask-composite: exclude; transition: opacity 200ms ease-out;${hover ? " opacity: 0;" : ""}${ring.spin ? ` animation: card-ring-turn ${ring.spin}s linear infinite;` : ""} }
${hover ? "&:hover::before, &:focus-within::before { opacity: 1; }\n" : ""}${ring.spin ? "@keyframes card-ring-turn { to { --card-ring-angle: 360deg; } }\n@media (prefers-reduced-motion: reduce) { &::before { animation: none; } }\n" : ""}`;
};
