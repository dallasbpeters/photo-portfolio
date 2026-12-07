import type { CSSProperties } from "react";
import {
  type CardLook,
  type CardMedia,
  cardFillCss,
  cardRingCss,
} from "../../../config/cardLook.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { CARD_IMAGE_WIDTH, optimizedAbsoluteSrc } from "../OptimizedImage";
import "./CardLook.css";

/** The card's border width: its ring's, its own, or the 1px every card has. */
const borderOf = (element: ReviewConceptElement): number =>
  element.cardLook?.ring?.width ??
  element.borderTopWidth ??
  element.borderWidth ??
  1;

/** The radius of the card's corner inside its border. */
export const innerRadius = (element: ReviewConceptElement): number =>
  Math.max(0, element.radius - borderOf(element));

/**
 * A card's picture or video (cardLook.ts): across its top, out to its edges,
 * or behind its words, darkened so they stay readable.
 */
export function CardMediaView({
  element,
  media,
}: {
  element: ReviewConceptElement;
  media: CardMedia;
}) {
  const top = media.placement === "top";
  // The curve inside the card's border, not its outer one: the media sits
  // inside the border, and the outer curve left the card showing at the
  // corner.
  const radius = `${innerRadius(element)}px`;
  const style: CSSProperties = top
    ? {
        borderTopLeftRadius: radius,
        borderTopRightRadius: radius,
        height: media.height,
        margin: `-${element.paddingY}px -${element.paddingX}px 0`,
      }
    : ({
        "--card-media-dim": media.dim / 100,
        borderRadius: radius,
      } as CSSProperties);
  const fit: CSSProperties = {
    objectFit: media.fit,
    objectPosition: media.position,
  };
  return (
    <div
      aria-hidden={top ? undefined : true}
      className="card-media"
      data-placement={media.placement}
      style={style}
    >
      {media.kind === "video" ? (
        <video autoPlay loop muted playsInline src={media.url} style={fit} />
      ) : (
        // biome-ignore lint/correctness/useImageSize: sized by its box (CardLook.css), whatever the picture's own size
        <img
          alt=""
          decoding="async"
          loading="lazy"
          src={optimizedAbsoluteSrc(media.url, CARD_IMAGE_WIDTH)}
          style={fit}
        />
      )}
    </div>
  );
}

/** The card's own style with its look: the gradient over its color, and the
 * ring's colors and width for CardLook.css to draw. */
export const cardLookStyle = (
  look: CardLook | undefined,
  style: CSSProperties
): CSSProperties => {
  if (!look) {
    return style;
  }
  const { fill, ring } = look;
  return {
    ...style,
    // Inside the border only: under a translucent border it repeats.
    ...(fill ? { background: `${cardFillCss(fill)} padding-box` } : {}),
    ...(ring
      ? ({
          "--card-ring": cardRingCss(ring),
          "--card-ring-speed": `${ring.spin || 1}s`,
          "--card-ring-width": `${ring.width}px`,
          border: `${ring.width}px solid transparent`,
        } as CSSProperties)
      : {}),
  };
};

/** The card's data attributes for its look. */
export const cardLookAttrs = (look: CardLook | undefined) => ({
  "data-media": look?.media?.placement,
  "data-ring": look?.ring?.show,
  "data-ring-spin": look?.ring?.spin ? "" : undefined,
});
