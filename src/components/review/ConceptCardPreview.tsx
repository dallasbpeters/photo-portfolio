import type { CSSProperties, ReactNode } from "react";
import { conceptFontStack } from "../../../config/conceptFont.js";
import { iconSizeOf } from "../../../config/conceptKinds.js";
import { textWords, type WordStyle } from "../../../config/conceptWords.js";
import {
  type ReviewConceptElement,
  splitCardText,
} from "../../../config/reviewConcept.js";
import { ConceptIcon } from "./ConceptIcon";
import { ConceptSlotsView } from "./ConceptSlotsView";
import { ConceptWords } from "./ConceptWords";
import { useConceptFont } from "./useConceptFont";

type Draw = (element: ReviewConceptElement) => ReactNode;

/**
 * The title's own type (CardTypeLook): each setting it leaves unset is the
 * body's, which the card itself carries.
 */
const titleStyle = (element: ReviewConceptElement): CSSProperties => {
  const face = element.titleTypeface;
  return {
    color: element.titleColor,
    fontFamily:
      face &&
      conceptFontStack(
        face.fontFamily,
        face.fontRef,
        face.fontId,
        face.fontVar
      ),
    fontWeight: element.titleWeight,
    lineHeight: element.titleLineHeight,
  };
};

/**
 * A card's word styles, split between its title and body: the words are
 * counted through both (title first), so each part gets its own, counted
 * from its own start.
 */
const cardWords = (title: string, styles: WordStyle[]) => {
  const count = textWords(title).filter((p) => !p.space).length;
  return {
    body: styles
      .filter((s) => s.word >= count)
      .map((s) => ({ ...s, word: s.word - count })),
    title: styles.filter((s) => s.word < count),
  };
};

/** A card: its icon, title and body lead its header; its slots follow. */
export function ConceptCardPreview({
  bodyDraw,
  draw,
  element,
  style,
}: {
  bodyDraw: Draw;
  draw: Draw;
  element: ReviewConceptElement;
  style: CSSProperties;
}) {
  const face = element.titleTypeface;
  useConceptFont(face?.fontFamily ?? "", face?.fontRef, face?.fontId);
  const card = splitCardText(element.text);
  const words = cardWords(card.title, element.wordStyles ?? []);
  // Title and copy lead the header; children stay in the body; blank is absent.
  const title = card.title.trim();
  const body = card.body.trim();
  const hasHeaderLead = Boolean(element.iconName || title);
  const lead =
    hasHeaderLead || body ? (
      <div className="concept-slot__lead review-concepts__card-text">
        {element.iconName ? (
          <ConceptIcon
            color={element.iconColor}
            name={element.iconName}
            size={iconSizeOf(element)}
            svg={element.iconSvg}
          />
        ) : null}
        {title ? (
          <strong style={titleStyle(element)}>
            {words.title.length ? (
              <ConceptWords styles={words.title} text={card.title} />
            ) : (
              card.title
            )}
          </strong>
        ) : null}
        {body ? (
          <p style={{ fontSize: element.bodySize ?? element.fontSize }}>
            {words.body.length ? (
              <ConceptWords styles={words.body} text={card.body} />
            ) : (
              card.body
            )}
          </p>
        ) : null}
      </div>
    ) : undefined;
  return (
    <article
      className="review-concepts__card-preview"
      data-full-height={element.fullHeight || undefined}
      style={style}
    >
      <ConceptSlotsView
        bodyDraw={bodyDraw}
        dividers={element.dividers}
        draw={draw}
        lead={lead}
        slots={element.slots}
      />
    </article>
  );
}
