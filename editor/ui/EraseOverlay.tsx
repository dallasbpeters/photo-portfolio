import { useEffect, useRef, useState } from "react";
import {
  drawStrokes,
  type ErasePoint,
  type EraseStroke,
  type Rect,
} from "../erase";

interface EraseOverlayProps {
  /** Percent of the picture's width. */
  brush: number;
  /** The picture, to paint over. */
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  isDisabled: boolean;
  onStroke: (stroke: EraseStroke) => void;
  strokes: EraseStroke[];
}

/** Where the picture is drawn, in the overlay's own pixels. */
const pictureRect = (
  picture: HTMLCanvasElement,
  overlay: HTMLCanvasElement
): Rect => {
  const p = picture.getBoundingClientRect();
  const o = overlay.getBoundingClientRect();
  return {
    height: p.height,
    width: p.width,
    x: p.left - o.left,
    y: p.top - o.top,
  };
};

const MARK = "rgb(255 64 96 / 0.55)";

/** The eraser's brush: paint over what to take out of the picture. */
export function EraseOverlay({
  brush,
  canvasRef,
  isDisabled,
  onStroke,
  strokes,
}: EraseOverlayProps) {
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [drawing, setDrawing] = useState<EraseStroke | null>(null);

  // Drawn again on every change, and when the window changes size.
  useEffect(() => {
    const overlay = overlayRef.current;
    const picture = canvasRef.current;
    if (!(overlay && picture)) {
      return;
    }
    const paint = () => {
      overlay.width = overlay.clientWidth;
      overlay.height = overlay.clientHeight;
      const ctx = overlay.getContext("2d");
      if (!ctx) {
        return;
      }
      const rect = pictureRect(picture, overlay);
      const live = drawing ? [drawing] : [];
      drawStrokes(ctx, [...strokes, ...live], rect, MARK);
      if (cursor) {
        ctx.strokeStyle = "rgb(255 255 255 / 0.9)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(
          cursor.x,
          cursor.y,
          ((brush / 100) * rect.width) / 2,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }
    };
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(overlay);
    return () => observer.disconnect();
  }, [brush, canvasRef, cursor, drawing, strokes]);

  const pointOf = (e: React.PointerEvent): ErasePoint | null => {
    const overlay = overlayRef.current;
    const picture = canvasRef.current;
    if (!(overlay && picture)) {
      return null;
    }
    const rect = pictureRect(picture, overlay);
    const o = overlay.getBoundingClientRect();
    return {
      x: (e.clientX - o.left - rect.x) / rect.width,
      y: (e.clientY - o.top - rect.y) / rect.height,
    };
  };

  const track = (e: React.PointerEvent) => {
    const o = overlayRef.current?.getBoundingClientRect();
    if (o) {
      setCursor({ x: e.clientX - o.left, y: e.clientY - o.top });
    }
  };

  return (
    <canvas
      aria-label="Paint over what to remove"
      className={`absolute inset-0 h-full w-full touch-none ${isDisabled ? "pointer-events-none" : "cursor-none"}`}
      onPointerDown={(e) => {
        const p = pointOf(e);
        if (!p) {
          return;
        }
        e.currentTarget.setPointerCapture(e.pointerId);
        setDrawing({ points: [p], width: brush / 100 });
      }}
      onPointerLeave={() => setCursor(null)}
      onPointerMove={(e) => {
        track(e);
        const p = pointOf(e);
        if (drawing && p) {
          setDrawing({ ...drawing, points: [...drawing.points, p] });
        }
      }}
      onPointerUp={() => {
        if (drawing) {
          onStroke(drawing);
        }
        setDrawing(null);
      }}
      ref={overlayRef}
    />
  );
}
