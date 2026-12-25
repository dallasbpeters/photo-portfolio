import { Plus, RotateCcw, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ColorWell } from "../ColorWell";
import { numberOr } from "./generators/liquidColor";
import {
  addedPoint,
  MAX_MESH_POINTS,
  MAX_REACH,
  MESH_KEY,
  type MeshPoint,
  MIN_REACH,
  meshPointsOf,
  meshPointsText,
} from "./generators/meshPoints";
import { RangeField } from "./StudioFields";
import type { StudioParam, StudioValues } from "./types";
import "./MeshPoints.css";

/**
 * The mesh gradient's points, by hand (generators/meshPoints.ts).
 *
 * On the preview: drag a point to move it, drag its ring to change its
 * reach, double-click an empty spot to add a point there. In the panel:
 * each point's color and reach, Add point, and Back to the seed.
 */

/**
 * The ring drawn round a point, as a share of the picture's short side at a
 * reach of 1 and a scale of 1: about where its color gives way to the next.
 */
const RING = 0.25;

type Change = (key: string, value: string) => void;

interface Fit {
  h: number;
  w: number;
  x: number;
  y: number;
}

/** Where the picture is drawn inside the preview box, in CSS pixels. */
const fitIn = (box: HTMLElement, size: { h: number; w: number }): Fit => {
  const img = box.querySelector("img, canvas:not(.studio__paint-layer)");
  const outer = box.getBoundingClientRect();
  const rect = img ? img.getBoundingClientRect() : outer;
  const k = Math.min(rect.width / size.w, rect.height / size.h);
  return {
    h: size.h * k,
    w: size.w * k,
    x: rect.left - outer.left + (rect.width - size.w * k) / 2,
    y: rect.top - outer.top + (rect.height - size.h * k) / 2,
  };
};

const ringOf = (point: MeshPoint, fit: Fit, scale: number) =>
  (point.reach * RING * Math.min(fit.w, fit.h)) / Math.max(scale, 0.05);

interface Drag {
  index: number;
  mode: "move" | "reach";
}

/** The points over the preview, when the tool shows a mesh. */
export function MeshHandles({
  params,
  ...props
}: Parameters<typeof Handles>[0] & { params: StudioParam[] }) {
  const shown = params.some(
    (p) => p.type === "meshPoints" && (!p.when || p.when(props.values))
  );
  return shown ? <Handles {...props} /> : null;
}

/** The points over the preview, to drag. Sits inside the preview box. */
function Handles({
  colors,
  onChange,
  size,
  values,
}: {
  /** The colors the gradient draws with: what the seed's points are. */
  colors: string[];
  onChange: Change;
  size: { h: number; w: number };
  values: StudioValues;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [fit, setFit] = useState<Fit | null>(null);
  const points = meshPointsOf(values, colors);
  const scale = numberOr(values.scale, 1.2);

  useLayoutEffect(() => {
    const box = ref.current?.parentElement;
    if (!box) {
      return;
    }
    const measure = () => setFit(fitIn(box, size));
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(box);
    return () => seen.disconnect();
  }, [size]);

  const save = (next: MeshPoint[]) => onChange(MESH_KEY, meshPointsText(next));

  /** The pointer, 0 to 1 over the picture. */
  const spotOf = (e: { clientX: number; clientY: number }) => {
    const outer = ref.current?.getBoundingClientRect();
    if (!(outer && fit)) {
      return null;
    }
    return {
      x: (e.clientX - outer.left - fit.x) / fit.w,
      y: (e.clientY - outer.top - fit.y) / fit.h,
    };
  };

  const begin = (e: React.PointerEvent, index: number, mode: Drag["mode"]) => {
    if (e.button !== 0) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { index, mode };
  };

  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    const at = spotOf(e);
    const point = d ? points[d.index] : undefined;
    if (!(d && at && point && fit)) {
      return;
    }
    const next = [...points];
    if (d.mode === "move") {
      next[d.index] = { ...point, x: at.x, y: at.y };
    } else {
      const px = Math.hypot((at.x - point.x) * fit.w, (at.y - point.y) * fit.h);
      const reach = (px * scale) / (RING * Math.min(fit.w, fit.h));
      next[d.index] = {
        ...point,
        reach: Math.min(MAX_REACH, Math.max(MIN_REACH, reach)),
      };
    }
    save(next);
  };

  const end = () => {
    drag.current = null;
  };

  /** Double-click an empty spot to add a point there. */
  const addAt = (e: MouseEvent) => {
    const at = spotOf(e);
    if (at && at.x >= 0 && at.x <= 1 && at.y >= 0 && at.y <= 1) {
      save(addedPoint(points, colors, at));
    }
  };
  const addAtRef = useRef(addAt);
  addAtRef.current = addAt;

  // Points are placed by pointer on the picture; the panel lists them for the
  // keyboard. So the box listens itself, and is not a control.
  useEffect(() => {
    const box = ref.current;
    if (!box) {
      return;
    }
    const onDoubleClick = (e: MouseEvent) => addAtRef.current(e);
    box.addEventListener("dblclick", onDoubleClick);
    return () => box.removeEventListener("dblclick", onDoubleClick);
  }, []);

  /** A dragged handle holds the pointer, so its moves come to the handle. */
  const dragging = {
    onLostPointerCapture: end,
    onPointerMove: move,
    onPointerUp: end,
  };

  return (
    <div className="mesh-handles" ref={ref}>
      {fit
        ? points.map((point, i) => {
            const left = fit.x + point.x * fit.w;
            const top = fit.y + point.y * fit.h;
            const ring = ringOf(point, fit, scale);
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: a point is its place in the list
              <span key={i}>
                <span
                  className="mesh-handles__ring"
                  {...dragging}
                  onPointerDown={(e) => begin(e, i, "reach")}
                  style={{
                    height: ring * 2,
                    left: left - ring,
                    top: top - ring,
                    width: ring * 2,
                  }}
                  title="Drag to change how far this color reaches"
                />
                <span
                  className="mesh-handles__point"
                  {...dragging}
                  onPointerDown={(e) => begin(e, i, "move")}
                  style={{ background: point.color, left, top }}
                  title="Drag to move this point"
                />
              </span>
            );
          })
        : null}
    </div>
  );
}

/** The points in the panel: color and reach each, add, and back to the seed. */
export function MeshPointsField({
  colors,
  onChange,
  values,
}: {
  colors: string[];
  onChange: Change;
  values: StudioValues;
}) {
  const points = meshPointsOf(values, colors);
  const kept = Boolean(values[MESH_KEY]);
  const save = (next: MeshPoint[]) => onChange(MESH_KEY, meshPointsText(next));
  const patch = (i: number, change: Partial<MeshPoint>) =>
    save(points.map((p, k) => (k === i ? { ...p, ...change } : p)));
  return (
    <div className="mesh-points">
      <div className="mesh-points__head">
        <span>Mesh points</span>
        <span className="mesh-points__count">
          {points.length} of {MAX_MESH_POINTS}
        </span>
      </div>
      <ol className="mesh-points__list">
        {points.map((point, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a point is its place in the list
          <li className="mesh-points__row" key={i}>
            <ColorWell
              label={`Point ${i + 1} color`}
              onChange={(color) => patch(i, { color: color.slice(0, 7) })}
              value={point.color}
            />
            <div className="mesh-points__reach">
              <RangeField
                label={`Reach ${i + 1}`}
                max={MAX_REACH}
                min={MIN_REACH}
                onChange={(reach) => patch(i, { reach })}
                step={0.05}
                value={point.reach}
              />
            </div>
            <button
              aria-label={`Remove point ${i + 1}`}
              className="studio__icon"
              disabled={points.length <= 1}
              onClick={() => save(points.filter((_, k) => k !== i))}
              title="Remove this point"
              type="button"
            >
              <X size={14} />
            </button>
          </li>
        ))}
      </ol>
      <div className="mesh-points__actions">
        <button
          className="studio__button"
          disabled={points.length >= MAX_MESH_POINTS}
          onClick={() => save(addedPoint(points, colors))}
          type="button"
        >
          <Plus size={14} /> Add point
        </button>
        {kept ? (
          <button
            className="studio__button"
            onClick={() => onChange(MESH_KEY, "")}
            title="Place the points by the seed again, one per color"
            type="button"
          >
            <RotateCcw size={13} /> Back to the seed
          </button>
        ) : null}
      </div>
      <p className="mesh-points__hint">
        Drag a point on the preview to move it, or its ring to change its reach.
        Double-click the preview to add a point there.
      </p>
    </div>
  );
}
