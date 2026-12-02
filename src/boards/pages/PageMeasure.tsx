import { type RefObject, useEffect, useState } from "react";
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
  const rect = node.getBoundingClientRect();
  return {
    height: rect.height / scale,
    width: rect.width / scale,
    x: (rect.left - drawn.left) / scale,
    y: (rect.top - drawn.top) / scale,
  };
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
  useEffect(() => {
    const stage = surface.current;
    const onKey = (event: KeyboardEvent) => setAlt(event.altKey);
    const onPointerOver = (event: PointerEvent) => {
      setAlt(event.altKey);
      const target =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>("[data-move-id]")
          : null;
      setHovered(target?.dataset.moveId ?? null);
    };
    const onBlur = () => setAlt(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", onBlur);
    stage?.addEventListener("pointerover", onPointerOver);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", onBlur);
      stage?.removeEventListener("pointerover", onPointerOver);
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
