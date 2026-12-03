import { type CSSProperties, type ReactNode, useContext, useRef } from "react";
import { effectsProps } from "../../../config/conceptEffects.js";
import { flexSize } from "../../../config/conceptFlex.js";
import { layoutItemStyle } from "../../../config/conceptLayoutItem.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { PageLayersContext } from "./pageLayers";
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
  const layers = useContext(PageLayersContext);
  // A layer inside a group that links or reacts gets a box with its id.
  const named = layers?.ids.has(element.id) ?? false;
  const link = named ? (layers?.linkOf?.(element.id) ?? null) : null;
  if (!(flex || layoutItem || effects || fillGroup || named)) {
    return children;
  }
  const fx = effects ? effectsProps(effects) : null;
  return (
    <div
      className="concept-flex-item"
      data-editor-hidden={
        (named && layers?.editing && layers.hidden.has(element.id)) || undefined
      }
      data-fill-group={fillGroup || undefined}
      data-full-height={element.fullHeight || undefined}
      data-h={layoutItem?.height?.mode}
      data-ix-hidden={
        (named && !layers?.editing && layers?.hidden.has(element.id)) ||
        undefined
      }
      data-kind={element.kind}
      data-page-layer={named ? element.id : undefined}
      data-w={layoutItem?.width?.mode}
      inert={named && layers?.hidden.has(element.id)}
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
      {link ? (
        <a
          className="page-design__layer-link"
          href={link.href}
          {...(link.external
            ? { rel: "noopener noreferrer", target: "_blank" }
            : {})}
        >
          {children}
        </a>
      ) : (
        children
      )}
    </div>
  );
}
