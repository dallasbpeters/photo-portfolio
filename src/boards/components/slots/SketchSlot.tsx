import { useRef, useState } from "react";
import { toast } from "sonner";
import { type Point, sketchSvg, strokePath } from "../sketchSvg";
import { type SlotBox, uploadSlotFile } from "./slotBox";

/**
 * A Drawing node's area, drawn in with the pen. Double-click to draw; Done
 * saves the marks over whatever was drawn before, as one SVG.
 *
 * Points are read against the slot's box on screen, not the board, so the
 * marks land under the pen at any zoom.
 */
export function SketchSlot({
  box,
  color,
  label,
  onCommit,
  size,
  under,
}: {
  box: SlotBox;
  /** The pad's drawing size in pixels: what the marks are measured against. */
  size: { height: number; width: number };
  color: string;
  label: string;
  onCommit: (url: string) => void;
  /** The drawing so far, when there is one (not the empty placeholder). */
  under: string | null;
}) {
  const [strokes, setStrokes] = useState<Point[][] | null>(null);
  const [busy, setBusy] = useState(false);
  const area = useRef<SVGSVGElement>(null);
  const drawing = useRef<boolean>(false);

  if (strokes === null) {
    return (
      <button
        aria-label={`Double-click to draw in the ${label}`}
        className="node-slot node-slot--sketch"
        onDoubleClick={(e) => {
          e.stopPropagation();
          setStrokes([]);
        }}
        style={box}
        title={`Double-click to draw in the ${label}`}
        type="button"
      />
    );
  }

  const pointOf = (e: React.PointerEvent): Point | null => {
    const rect = area.current?.getBoundingClientRect();
    if (!(rect?.width && rect.height)) {
      return null;
    }
    return [
      ((e.clientX - rect.left) / rect.width) * size.width,
      ((e.clientY - rect.top) / rect.height) * size.height,
    ];
  };

  const save = async () => {
    if (strokes.length === 0) {
      setStrokes(null);
      return;
    }
    setBusy(true);
    try {
      const svg = sketchSvg({
        color,
        height: size.height,
        strokes,
        under,
        width: size.width,
      });
      const file = new File([svg], "drawing.svg", { type: "image/svg+xml" });
      onCommit(await uploadSlotFile(file));
      setStrokes(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't keep the drawing");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="node-slot node-slot--drawing" style={box}>
      <svg
        aria-label={`Drawing in the ${label}`}
        className="node-slot__pad"
        onPointerDown={(e) => {
          // The pen, not a drag of the node.
          e.stopPropagation();
          const p = pointOf(e);
          if (!p) {
            return;
          }
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = true;
          setStrokes((was) => [...(was ?? []), [p]]);
        }}
        onPointerMove={(e) => {
          const p = drawing.current ? pointOf(e) : null;
          if (!p) {
            return;
          }
          setStrokes((was) => {
            const list = was ?? [];
            const last = list.at(-1) ?? [];
            return [...list.slice(0, -1), [...last, p]];
          });
        }}
        onPointerUp={() => {
          drawing.current = false;
        }}
        preserveAspectRatio="none"
        ref={area}
        role="img"
        viewBox={`0 0 ${size.width} ${size.height}`}
      >
        <g
          fill="none"
          stroke={color}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={Math.max(2, Math.min(size.width, size.height) / 120)}
        >
          {strokes.map((points, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: strokes are only ever appended
            <path d={strokePath(points)} key={i} />
          ))}
        </g>
      </svg>
      <div className="node-slot__actions">
        <button
          className="node-slot__button"
          disabled={busy}
          onClick={() => setStrokes([])}
          onPointerDown={(e) => e.stopPropagation()}
          type="button"
        >
          Clear
        </button>
        <button
          className="node-slot__button"
          disabled={busy}
          onClick={() => setStrokes(null)}
          onPointerDown={(e) => e.stopPropagation()}
          type="button"
        >
          Cancel
        </button>
        <button
          className="node-slot__button node-slot__button--done"
          disabled={busy}
          onClick={() => void save()}
          onPointerDown={(e) => e.stopPropagation()}
          type="button"
        >
          {busy ? "Saving…" : "Done"}
        </button>
      </div>
    </div>
  );
}
