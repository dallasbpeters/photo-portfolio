import { type CSSProperties, type ReactNode, useContext, useRef } from "react";
import { triggerSource } from "../../../config/componentTriggers.js";
import { effectsProps } from "../../../config/conceptEffects.js";
import { flexSize } from "../../../config/conceptFlex.js";
import { layoutItemStyle } from "../../../config/conceptLayoutItem.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import {
  ElementPickContext,
  PageLayersContext,
  type SheetLink,
} from "./pageLayers";
import { CanvasTriggerContext } from "./siteStates";
import { useAppear } from "./useAppear";
import "./ConceptEffects.css";
import "./ConceptItemFrame.css";

function useVariantAction(element: ReviewConceptElement, children: ReactNode) {
  const rules = useContext(CanvasTriggerContext);
  const elementRules = rules.filter((t) => t.elementId === element.id);
  const action = elementRules.find((t) => !t.source);
  const scoped =
    element.kind === "canvas" && elementRules.some((t) => t.source);
  const content = scoped ? (
    <CanvasTriggerContext.Provider
      value={elementRules.map((t) => ({
        ...t,
        elementId: undefined,
        source: t.source,
      }))}
    >
      {children}
    </CanvasTriggerContext.Provider>
  ) : (
    children
  );
  return { action, content, scoped };
}

function FrameContent({
  element,
  action,
  link,
  children,
}: {
  element: ReviewConceptElement;
  action: boolean;
  link: SheetLink | null;
  children: ReactNode;
}) {
  if (link) {
    return (
      <a
        className="page-design__layer-link"
        href={link.href}
        // In the builder a click picks the layer; the page follows the link.
        onClick={(event) => {
          if (event.currentTarget.closest(".page-builder")) {
            event.preventDefault();
          }
        }}
        {...(link.external
          ? { rel: "noopener noreferrer", target: "_blank" }
          : {})}
      >
        {children}
      </a>
    );
  }
  return (
    <>
      {action ? <KeyboardAction element={element} /> : null}
      {children}
    </>
  );
}
function KeyboardAction({ element }: { element: ReviewConceptElement }) {
  if (element.kind === "button") {
    return null;
  }
  return (
    <button
      aria-label={element.layerName || element.text || element.kind}
      className="sr-only"
      type="button"
    >
      Change variant
    </button>
  );
}
/** Set to grow: it takes the room it is given (a canvas artwork too). */
const grows = (element: ReviewConceptElement) => (element.flex?.grow ?? 0) > 0;

/**
 * The box an element takes in a stack or grid when it sizes, places or
 * animates itself: flex grow and shrink, Framer's Fixed, Fill, Fit and %
 * sizes, limits, its position, and its effects. An element that does none
 * of that is drawn without one.
 */
/**
 * On the builder's canvas an item carries its id to be picked by, in a box
 * that takes no part in the layout (display: contents); elsewhere, nothing.
 */
function PickBox({
  children,
  id,
  on,
}: {
  children: ReactNode;
  id: string;
  on: boolean;
}) {
  return on ? (
    <div className="concept-pick" data-element-id={id}>
      {children}
    </div>
  ) : (
    children
  );
}

/** A CMS list copy's marks, for tabs that filter it (src/sites/cmsTabs.ts). */
const cmsAttrs = (element: ReviewConceptElement) =>
  element.cmsList
    ? { "data-cms-list": element.cmsList, "data-cms-tag": element.cmsTag ?? "" }
    : {};

function ItemFrame({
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
  const pickable = useContext(ElementPickContext);
  // A layer inside a group that links or reacts gets a box with its id.
  const { action, scoped, content } = useVariantAction(element, children);
  const named = layers?.ids.has(element.id) ?? false;
  const hidden = named && layers?.hidden.has(element.id);
  // A link set on the component itself (a button in a slot) or, for a
  // page layer, in the page's link list.
  const own: SheetLink | null = element.href
    ? { external: element.newTab === true, href: element.href }
    : null;
  const link = (named ? layers?.linkOf?.(element.id) : null) ?? own;
  // A box only for what needs one; the rest is drawn as it is.
  const boxed = [
    flex,
    layoutItem,
    effects,
    fillGroup,
    named,
    action,
    scoped,
    link,
    element.cmsList,
  ].some(Boolean);
  if (!boxed) {
    return (
      <PickBox id={element.id} on={pickable}>
        {content}
      </PickBox>
    );
  }
  const fx = effects ? effectsProps(effects) : null;
  return (
    <div
      className="concept-flex-item"
      {...cmsAttrs(element)}
      data-editor-hidden={(hidden && layers?.editing) || undefined}
      data-element-id={pickable ? element.id : undefined}
      data-fill-group={fillGroup || undefined}
      data-full-height={element.fullHeight || undefined}
      data-grow={grows(element) || undefined}
      data-h={layoutItem?.height?.mode}
      data-ix-hidden={(hidden && !layers?.editing) || undefined}
      data-kind={element.kind}
      data-page-layer={named ? element.id : undefined}
      data-variant-element={scoped ? element.id : undefined}
      data-variant-source={action && triggerSource(action)}
      data-w={layoutItem?.width?.mode}
      inert={hidden}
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
      <FrameContent action={Boolean(action)} element={element} link={link}>
        {content}
      </FrameContent>
    </div>
  );
}

/** A layer in its box; a CMS button its item gave no words is not drawn. */
export function ConceptItemFrame(props: {
  children: ReactNode;
  element: ReviewConceptElement;
  fillGroup: boolean;
}) {
  return props.element.cmsEmpty ? null : <ItemFrame {...props} />;
}
