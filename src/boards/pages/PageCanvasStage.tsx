import {
  Fragment,
  type KeyboardEvent,
  type PointerEvent,
  useRef,
  useState,
} from "react";
import { stepsOf } from "../../../config/conceptSteps.js";
import {
  boxOf,
  type PageBox,
  type PageDesign,
  pageElementBox,
} from "../../../config/pageDesign.js";
import {
  type Guides,
  NO_GUIDES,
  type ResizeHandle,
} from "../geometry/alignmentGuides";
import type { SnapIndex } from "../geometry/snapIndex";
import {
  dragMove,
  dragResize,
  type Gesture,
  HANDLES,
  pageSnapIndex,
} from "./canvasSnap";
import { PageDesignView } from "./PageDesignView";
import { pageGrid } from "./pageGrid";

interface Drag {
  before: PageBox;
  box: PageBox;
  guides: Guides;
  id: string;
  mode: "move" | ResizeHandle;
  scale: number;
  snap: SnapIndex;
  x: number;
  y: number;
}

/** A full-height section grows with its content, so only its sides pull. */
const SIDE_HANDLES: ResizeHandle[] = ["e", "w"];
const SIDES: Record<ResizeHandle, string> = {
  e: "right",
  n: "top",
  ne: "top right",
  nw: "top left",
  s: "bottom",
  se: "bottom right",
  sw: "bottom left",
  w: "left",
};

export function PageCanvasStage({
  page,
  onBox,
  onOpen,
  onSelect,
  selected,
  stepIndex,
}: {
  onBox: (id: string, box: PageBox) => void;
  /** A double click opens a component, as in Framer. */
  onOpen?: (id: string) => void;
  onSelect: (id: string) => void;
  page: PageDesign;
  selected: string | null;
  stepIndex: number;
}) {
  const drag = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<Drag | null>(null);
  const elements = stepsOf(page.concept)[stepIndex]?.elements ?? [];
  const selectedRoot = elements.find((element) => element.id === selected);
  const shown = preview
    ? { ...page, boxes: { ...page.boxes, [preview.id]: preview.box } }
    : page;
  const grid = pageGrid(elements.map((el, i) => pageElementBox(shown, el, i)));
  const start = (
    e: PointerEvent<HTMLButtonElement>,
    id: string,
    index: number,
    mode: Drag["mode"]
  ) => {
    if (e.button !== 0) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    onSelect(id);
    e.currentTarget.focus();
    e.currentTarget.setPointerCapture(e.pointerId);
    const box = boxOf(page, id, index);
    const sheet = e.currentTarget.closest(".page-design__sheet");
    drag.current = {
      before: box,
      box,
      guides: NO_GUIDES,
      id,
      mode,
      scale: (sheet?.getBoundingClientRect().width ?? page.width) / page.width,
      snap: pageSnapIndex(
        elements.flatMap((el, i) =>
          el.id === id ? [] : [{ ...pageElementBox(page, el, i), id: el.id }]
        ),
        page
      ),
      x: e.clientX,
      y: e.clientY,
    };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) {
      return;
    }
    const gesture: Gesture = {
      before: d.before,
      dx: (e.clientX - d.x) / d.scale,
      dy: (e.clientY - d.y) / d.scale,
      fullHeight: Boolean(elements.find((el) => el.id === d.id)?.fullHeight),
      // Holding ⌘ or Ctrl places freely, as on the board.
      options: { scale: e.metaKey || e.ctrlKey ? 0 : d.scale },
      page,
      shift: e.shiftKey,
      snap: d.snap,
    };
    const next =
      d.mode === "move" ? dragMove(gesture) : dragResize(gesture, d.mode);
    drag.current = { ...d, ...next };
    setPreview(drag.current);
  };
  const finish = () => {
    const d = drag.current;
    drag.current = null;
    setPreview(null);
    if (d && d.box !== d.before) {
      onBox(d.id, d.box);
    }
  };
  const cancel = () => {
    drag.current = null;
    setPreview(null);
  };
  const nudge = (e: KeyboardEvent, id: string, index: number) => {
    const direction = {
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
    }[e.key];
    if (!direction) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const box = boxOf(page, id, index);
    const by = e.shiftKey ? 10 : 1;
    onBox(id, {
      ...box,
      x: Math.max(
        0,
        Math.min(page.width - box.width, box.x + (direction[0] ?? 0) * by)
      ),
      y: Math.max(
        0,
        Math.min(
          page.height - (elements[index]?.fullHeight ? 1 : box.height),
          box.y + (direction[1] ?? 0) * by
        )
      ),
    });
  };
  if (page.grid?.enabled) {
    return (
      <div className="page-builder__stage">
        <PageDesignView
          layerControl={(id, label) => (
            <button
              aria-label={`Select ${label}`}
              aria-pressed={selected === id}
              className="page-builder__grid-select"
              onClick={() => onSelect(id)}
              type="button"
            />
          )}
          page={page}
          selectedChild={selectedRoot ? null : selected}
          stepIndex={stepIndex}
        />
      </div>
    );
  }
  const guides = preview?.guides ?? NO_GUIDES;
  return (
    <div className="page-builder__stage">
      <PageDesignView
        page={shown}
        selectedChild={selectedRoot ? null : selected}
        stepIndex={stepIndex}
      >
        {elements.map((el, i) => {
          const box = pageElementBox(shown, el, i);
          const label = el.text || el.kind;
          return (
            <Fragment key={el.id}>
              <button
                aria-label={`Move ${label}`}
                className="page-builder__move"
                onDoubleClick={() => onOpen?.(el.id)}
                onFocus={() => onSelect(el.id)}
                onKeyDown={(e) => nudge(e, el.id, i)}
                onPointerCancel={cancel}
                onPointerDown={(e) => start(e, el.id, i, "move")}
                onPointerMove={move}
                onPointerUp={finish}
                style={grid.style(box)}
                type="button"
              />
              {selected === el.id ? (
                <div
                  className="page-builder__selection"
                  style={grid.style(box)}
                >
                  {(el.fullHeight ? SIDE_HANDLES : HANDLES).map((handle) => (
                    <button
                      aria-label={`Resize ${label} from the ${SIDES[handle]}`}
                      className="page-builder__resize"
                      data-handle={handle}
                      key={handle}
                      onPointerCancel={cancel}
                      onPointerDown={(e) => start(e, el.id, i, handle)}
                      onPointerMove={move}
                      onPointerUp={finish}
                      tabIndex={-1}
                      type="button"
                    />
                  ))}
                  {preview?.id === el.id ? (
                    <span className="page-builder__size">
                      {preview.box.width} × {preview.box.height}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </Fragment>
          );
        })}
        {guides.vertical.length || guides.horizontal.length ? (
          <div
            aria-hidden
            className="page-builder__guides"
            style={{ height: page.height, width: page.width }}
          >
            {guides.vertical.map((guide) => (
              <span
                className="page-builder__guide"
                key={`v${guide.position}-${guide.from}`}
                style={{
                  height: guide.to - guide.from,
                  left: guide.position,
                  top: guide.from,
                  width: 1,
                }}
              />
            ))}
            {guides.horizontal.map((guide) => (
              <span
                className="page-builder__guide"
                key={`h${guide.position}-${guide.from}`}
                style={{
                  height: 1,
                  left: guide.from,
                  top: guide.position,
                  width: guide.to - guide.from,
                }}
              />
            ))}
          </div>
        ) : null}
      </PageDesignView>
    </div>
  );
}
