import { type PointerEvent, useRef, useState } from "react";
import type { PageBox } from "../../../config/pageDesign.js";

interface Rect {
  height: number;
  width: number;
  x: number;
  y: number;
}

/** Below this many page pixels a press is a click on the page, not a drag. */
const MIN_DRAG = 3;

const touches = (a: Rect, b: Rect) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

/**
 * Framer's marquee: drag across the empty page to select every layer the
 * rectangle touches. The surface sits under the layers, so pressing a layer
 * still moves it.
 */
export function useMarquee(
  page: { height: number; width: number },
  onSelectMany?: (ids: string[]) => void
) {
  const origin = useRef<{ scale: number; top: number; left: number } | null>(
    null
  );
  const start = useRef({ x: 0, y: 0 });
  const [rect, setRect] = useState<Rect | null>(null);
  const toPage = (e: PointerEvent) => {
    const o = origin.current;
    return o
      ? {
          x: Math.max(0, Math.min(page.width, (e.clientX - o.left) / o.scale)),
          y: Math.max(0, Math.min(page.height, (e.clientY - o.top) / o.scale)),
        }
      : start.current;
  };
  const surface = (boxes: (PageBox & { id: string })[]) =>
    onSelectMany ? (
      <div
        aria-hidden
        className="page-builder__marquee-surface"
        onPointerCancel={() => {
          origin.current = null;
          setRect(null);
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) {
            return;
          }
          const bounds = e.currentTarget.getBoundingClientRect();
          origin.current = {
            left: bounds.left,
            scale: bounds.width / page.width || 1,
            top: bounds.top,
          };
          start.current = toPage(e);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!origin.current) {
            return;
          }
          const at = toPage(e);
          const next = {
            height: Math.abs(at.y - start.current.y),
            width: Math.abs(at.x - start.current.x),
            x: Math.min(at.x, start.current.x),
            y: Math.min(at.y, start.current.y),
          };
          if (next.width < MIN_DRAG && next.height < MIN_DRAG) {
            return;
          }
          setRect(next);
          onSelectMany(
            boxes.filter((box) => touches(next, box)).map((box) => box.id)
          );
        }}
        onPointerUp={() => {
          origin.current = null;
          setRect(null);
        }}
      >
        {rect ? (
          <span
            className="page-builder__marquee"
            style={{
              height: rect.height,
              left: rect.x,
              top: rect.y,
              width: rect.width,
            }}
          />
        ) : null}
      </div>
    ) : null;
  return { surface };
}
