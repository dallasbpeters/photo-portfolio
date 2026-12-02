import { type RefObject, useEffect, useRef, useState } from "react";
import {
  type PageBox,
  type PageDesign,
  pageElementBox,
} from "../../../config/pageDesign.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { HAIRLINE, measure } from "./measureGeometry";

/** A layer's box in page pixels: a top-level layer's own box, a nested
 * one read off its marked node on the drawn sheet. */
const layerBox = (
  stage: HTMLElement,
  page: PageDesign,
  elements: ReviewConceptElement[],
  id: string
): PageBox | null => {
  const index = elements.findIndex((el) => el.id === id);
  if (index >= 0) {
    return pageElementBox(page, elements[index], index);
  }
  const sheet = stage.querySelector(".page-design__sheet");
  const node = sheet?.querySelector(`[data-concept-id="${CSS.escape(id)}"]`);
  if (!(sheet && node)) {
    return null;
  }
  const drawn = sheet.getBoundingClientRect();
  const scale = drawn.width / page.width;
  const rect = rectOf(node);
  return {
    height: rect.height / scale,
    width: rect.width / scale,
    x: (rect.left - drawn.left) / scale,
    y: (rect.top - drawn.top) / scale,
  };
};

/** What marks a layer on the drawn sheet: a nested one's node or a
 * top-level one's. */
const LAYER_NODE = "[data-concept-id], [data-page-layer]";

/** A node's box on screen. A wrapper drawn with `display: contents` has
 * none of its own, so it takes the box around its children. */
const rectOf = (node: Element) => {
  const own = node.getBoundingClientRect();
  if (own.width || own.height || !node.children.length) {
    return own;
  }
  const rects = [...node.children].map((child) => rectOf(child));
  const left = Math.min(...rects.map((r) => r.left));
  const top = Math.min(...rects.map((r) => r.top));
  const right = Math.max(...rects.map((r) => r.right));
  const bottom = Math.max(...rects.map((r) => r.bottom));
  return {
    bottom,
    height: bottom - top,
    left,
    right,
    top,
    width: right - left,
  };
};

/** The layer under the pointer to measure to: the innermost one that isn't
 * the selection, so pointing at the selection itself measures to its
 * parent, as Figma does. It reads the drawn sheet under the move handles,
 * which cover each whole top-level layer and would hide its nested ones. */
const layerUnder = (
  stage: HTMLElement,
  x: number,
  y: number,
  selected: string | null
): string | null => {
  for (const hit of stage.ownerDocument.elementsFromPoint(x, y)) {
    const layer = stage.contains(hit)
      ? hit.closest<HTMLElement>(LAYER_NODE)
      : null;
    const id = layer?.dataset.conceptId ?? layer?.dataset.pageLayer;
    if (id && id !== selected) {
      return id;
    }
  }
  return null;
};

/**
 * Hold ⌥ with a layer selected to see its distance to the layer under the
 * pointer, or to the page's edges. It listens for itself, so pointing
 * around with ⌥ held re-renders these few lines and nothing else, and it
 * works out boxes only while ⌥ is down.
 */
export function PageMeasure({
  elements,
  page,
  selected,
  surface,
}: {
  /** The step's top-level layers. */
  elements: ReviewConceptElement[];
  page: PageDesign;
  selected: string | null;
  /** The stage, where the pointer is watched. */
  surface: RefObject<HTMLElement | null>;
}) {
  const [alt, setAlt] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  useEffect(() => {
    const stage = surface.current;
    const onKey = (event: KeyboardEvent) => setAlt(event.altKey);
    // Crossing into a layer always looks; moving within one only while ⌥
    // is down, so plain pointing costs nothing.
    const onPointer = (event: PointerEvent) => {
      setAlt(event.altKey);
      if (stage && (event.type === "pointerover" || event.altKey)) {
        setHovered(
          layerUnder(stage, event.clientX, event.clientY, selectedRef.current)
        );
      }
    };
    const onBlur = () => setAlt(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", onBlur);
    stage?.addEventListener("pointerover", onPointer);
    stage?.addEventListener("pointermove", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", onBlur);
      stage?.removeEventListener("pointerover", onPointer);
      stage?.removeEventListener("pointermove", onPointer);
    };
  }, [surface]);
  const stage = surface.current;
  if (!(alt && selected && stage)) {
    return null;
  }
  const selectedBox = layerBox(stage, page, elements, selected);
  if (!selectedBox) {
    return null;
  }
  const target =
    hovered && hovered !== selected
      ? layerBox(stage, page, elements, hovered)
      : null;
  const targetBox = target ?? {
    height: page.height,
    width: page.width,
    x: 0,
    y: 0,
  };
  return (
    <div
      aria-hidden
      className="page-builder__guides page-builder__measure"
      style={{ height: page.height, width: page.width }}
    >
      {target ? (
        <span
          className="page-builder__measure-target"
          style={{
            height: target.height,
            left: target.x,
            top: target.y,
            width: target.width,
          }}
        />
      ) : null}
      {measure(selectedBox, targetBox).map((line) => (
        <span
          className="page-builder__measure-line"
          key={`${line.x1},${line.y1},${line.x2},${line.y2}`}
          style={{
            height: line.y1 === line.y2 ? HAIRLINE : line.y2 - line.y1,
            left: line.x1,
            top: line.y1,
            width: line.x1 === line.x2 ? HAIRLINE : line.x2 - line.x1,
          }}
        >
          <span className="page-builder__measure-value">{line.length}</span>
        </span>
      ))}
    </div>
  );
}
