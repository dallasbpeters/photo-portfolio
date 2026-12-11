import type { CSSProperties } from "react";
import {
  type CardExpand,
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

/** Which way the arrow points: out through its corner. */
const ARROW_TURN: Record<CardExpand["corner"], number> = {
  "bottom-left": 180,
  "bottom-right": 90,
  "top-left": -90,
  "top-right": 0,
};

/**
 * The circle in a card's corner, with its arrow. Under the pointer the
 * circle grows until it fills the card (CardLook.css); the arrow stays.
 */
export function CardExpandView({
  element,
  expand,
}: {
  element: ReviewConceptElement;
  expand: CardExpand;
}) {
  const [y, x] = expand.corner.split("-") as [
    "top" | "bottom",
    "left" | "right",
  ];
  const place = {
    [x]: element.paddingX,
    [y]: element.paddingY,
    height: expand.size,
    width: expand.size,
  };
  return (
    <span aria-hidden className="card-expand">
      <span
        className="card-expand__circle"
        style={{ ...place, background: expand.color }}
      />
      <span className="card-expand__arrow" style={place}>
        <svg
          aria-hidden
          fill="none"
          height={expand.size * 0.42}
          stroke={expand.icon}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          style={{ rotate: `${ARROW_TURN[expand.corner]}deg` }}
          viewBox="0 0 24 24"
          width={expand.size * 0.42}
        >
          <path d="M7 17L17 7M17 7H7M17 7V17" />
        </svg>
      </span>
    </span>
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
  const { expand, fill, media, ring } = look;
  const behind = media?.placement === "background";
  return {
    ...style,
    // A picture behind the words: light words on it (it is darkened), and
    // the card as tall as the picture is set, not shrunk to its words.
    ...(behind ? { color: "#ffffff", minHeight: media.height } : {}),
    ...(expand?.ink
      ? ({ "--card-expand-ink": expand.ink } as CSSProperties)
      : {}),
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

/** "ink" when the filled card recolors its words, "" when it keeps them. */
const expandAttr = (expand: CardExpand | undefined) => {
  if (!expand) {
    return;
  }
  return expand.ink ? "ink" : "";
};

/** What a card draws under its words: its picture, its corner circle. */
export function CardLookLayers({
  element,
  look,
}: {
  element: ReviewConceptElement;
  look: CardLook | undefined;
}) {
  return (
    <>
      {look?.media ? (
        <CardMediaView element={element} media={look.media} />
      ) : null}
      {look?.expand ? (
        <CardExpandView element={element} expand={look.expand} />
      ) : null}
    </>
  );
}

/** The card's data attributes for its look. */
export const cardLookAttrs = (look: CardLook | undefined) => ({
  "data-expand": expandAttr(look?.expand),
  "data-media": look?.media?.placement,
  "data-ring": look?.ring?.show,
  "data-ring-spin": look?.ring?.spin ? "" : undefined,
});
