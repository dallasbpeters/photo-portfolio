import type { CSSProperties, ReactNode } from "react";
import { flexSize } from "../../../config/conceptFlex.js";
import { layoutItemStyle } from "../../../config/conceptLayoutItem.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import "./ConceptItemFrame.css";

/**
 * The box an element takes in a stack or grid when it sizes or places
 * itself: flex grow and shrink, Framer's Fixed, Fill, Fit and % sizes,
 * limits, and its position. An element that does none of that is drawn
 * without one.
 */
export function ConceptItemFrame({
  children,
  element,
  fillGroup,
}: {
  children: ReactNode;
  element: ReviewConceptElement;
  fillGroup: boolean;
}) {
  const { flex, layoutItem } = element;
  if (!(flex || layoutItem || fillGroup)) {
    return children;
  }
  return (
    <div
      className="concept-flex-item"
      data-fill-group={fillGroup || undefined}
      data-full-height={element.fullHeight || undefined}
      data-h={layoutItem?.height?.mode}
      data-kind={element.kind}
      data-w={layoutItem?.width?.mode}
      style={
        {
          ...(flex ? { flex: flexSize(flex) } : {}),
          ...(layoutItem ? layoutItemStyle(layoutItem) : {}),
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}
