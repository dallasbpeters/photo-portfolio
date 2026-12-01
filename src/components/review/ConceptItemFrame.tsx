import { type CSSProperties, type ReactNode, useRef } from "react";
import { effectsProps } from "../../../config/conceptEffects.js";
import { flexSize } from "../../../config/conceptFlex.js";
import { layoutItemStyle } from "../../../config/conceptLayoutItem.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { useAppear } from "./useAppear";
import "./ConceptEffects.css";
import "./ConceptItemFrame.css";

/**
 * The box an element takes in a stack or grid when it sizes, places or
 * animates itself: flex grow and shrink, Framer's Fixed, Fill, Fit and %
 * sizes, limits, its position, and its effects. An element that does none
 * of that is drawn without one.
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
  const { effects, flex, layoutItem } = element;
  const ref = useRef<HTMLDivElement>(null);
  useAppear(ref, effects?.appear);
  if (!(flex || layoutItem || effects || fillGroup)) {
    return children;
  }
  const fx = effects ? effectsProps(effects) : null;
  return (
    <div
      className="concept-flex-item"
      data-fill-group={fillGroup || undefined}
      data-full-height={element.fullHeight || undefined}
      data-h={layoutItem?.height?.mode}
      data-kind={element.kind}
      data-w={layoutItem?.width?.mode}
      {...fx?.attrs}
      ref={ref}
      style={
        {
          ...(flex ? { flex: flexSize(flex) } : {}),
          ...(layoutItem ? layoutItemStyle(layoutItem) : {}),
          ...fx?.style,
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}
