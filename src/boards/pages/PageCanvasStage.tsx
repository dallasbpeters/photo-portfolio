import {
  Fragment,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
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
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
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
  roundBox,
} from "./canvasSnap";
import { useCmsCanvas } from "./cms/cmsPreview";
import { hoverLayer } from "./layerHover";
import { PageDesignView } from "./PageDesignView";
import { PageGuides } from "./PageGuides";
import { PageMeasure } from "./PageMeasure";
import { SelectionBox, SIDES, unionOf } from "./PageSelectionBox";
import { PageTextEdit } from "./PageTextEdit";
import { pageGrid } from "./pageGrid";
import { GRID_LAYER_TYPE } from "./pageLibraryDrag";
import { useMarquee } from "./pageMarquee";
import "./PageCanvasStage.css";
import { layerText } from "../../../config/conceptKinds.js";

interface Drag {
  before: PageBox;
  box: PageBox;
  /** ⌥ held on a move: drop a copy and leave the original. */
  copy?: boolean;
  /** The rest of a multi-selection, where each began; it moves along. */
  group: Record<string, PageBox>;
  guides: Guides;
  id: string;
  mode: "move" | ResizeHandle;
  scale: number;
  /** Sizing a multi-selection: each layer's box when it began. */
  scaling?: Record<string, PageBox>;
  snap: SnapIndex;
  x: number;
  y: number;
}

/** A full-height section grows with its content, so only its sides pull. */
const SIDE_HANDLES: ResizeHandle[] = ["e", "w"];

/** The id a multi-selection's own box is dragged by: no layer has it. */
const SELECTION = "selection";

/** Each layer of a sized selection, kept where it was inside the box. */
const scaled = (d: Drag, from: Record<string, PageBox>) => {
  const sx = d.box.width / Math.max(1, d.before.width);
  const sy = d.box.height / Math.max(1, d.before.height);
  return Object.fromEntries(
    Object.entries(from).map(([id, b]) => [
      id,
      roundBox({
        height: b.height * sy,
        width: b.width * sx,
        x: d.box.x + (b.x - d.before.x) * sx,
        y: d.box.y + (b.y - d.before.y) * sy,
      }),
    ])
  );
};

/** What a drag changes: a sized selection's layers, or the lead and the rest. */
const changed = (d: Drag): Record<string, PageBox> =>
  d.scaling ? scaled(d, d.scaling) : { ...moved(d), [d.id]: d.box };

/** The others in a group move by the lead layer's change. */
const moved = (d: Drag) =>
  Object.fromEntries(
    Object.entries(d.group).map(([id, box]) => [
      id,
      roundBox({
        ...box,
        x: box.x + d.box.x - d.before.x,
        y: box.y + d.box.y - d.before.y,
      }),
    ])
  );

/**
 * The innermost layer of root layer `rootId` under a point: what a
 * double-click on a group picks. Null when only the root is there.
 */
export const layerAt = (
  from: Element,
  rootId: string,
  x: number,
  y: number
): string | null => {
  const sheet = from.closest(".page-design__sheet");
  const root = sheet?.querySelector(
    `[data-page-layer="${CSS.escape(rootId)}"]`
  );
  for (const hit of from.ownerDocument.elementsFromPoint(x, y)) {
    const marked = root?.contains(hit)
      ? hit.closest<HTMLElement>("[data-concept-id]")
      : null;
    const id = marked?.dataset.conceptId;
    if (id && id !== rootId && root?.contains(marked)) {
      return id;
    }
  }
  return null;
};

export function PageCanvasStage({
  editing,
  onEdited,
  page,
  onBoxes,
  onDuplicate,
  onMenu,
  onOpen,
  onSelect,
  onSelectMany,
  onToggle,
  selected,
  selection = selected ? [selected] : [],
  stepIndex,
  zoom,
}: {
  /** The layer whose words are being typed on the canvas. */
  editing?: ReviewConceptElement | null;
  /** Typing finished: the new words, or null when nothing changed. */
  onEdited?: (text: string | null) => void;
  onBoxes: (boxes: Record<string, PageBox>) => void;
  /** An ⌥-drag: copies of the dragged layers, dropped at these boxes. */
  onDuplicate?: (boxes: Record<string, PageBox>) => void;
  /** A right-click on a layer, where the menu should open. */
  onMenu?: (id: string, at: { x: number; y: number }) => void;
  /** A double click opens a component, as in Framer. */
  onOpen?: (id: string) => void;
  onSelect: (id: string) => void;
  /** A marquee picks every layer it touches. */
  onSelectMany?: (ids: string[]) => void;
  /** Shift-click adds a layer to the selection or takes it out. */
  onToggle?: (id: string) => void;
  page: PageDesign;
  selected: string | null;
  /** Every selected root layer, `selected` first. */
  selection?: string[];
  stepIndex: number;
  /** A fixed zoom; the page fits its width without one. */
  zoom?: number;
}) {
  const drag = useRef<Drag | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState<Drag | null>(null);
  const marquee = useMarquee(page, onSelectMany);
  const elements = stepsOf(page.concept)[stepIndex]?.elements ?? [];
  const selectedRoot = elements.find((element) => element.id === selected);
  const fullHeight = (id: string) =>
    Boolean(elements.find((el) => el.id === id)?.fullHeight);
  const several = selection.length > 1;
  // Sections show their CMS content, as on the site (cmsPreview.ts).
  const filled = useCmsCanvas(page);
  const shown = preview
    ? {
        ...filled,
        boxes: { ...page.boxes, ...changed(preview) },
      }
    : filled;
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
    if (mode === "move" && e.shiftKey && onToggle) {
      onToggle(id);
      return;
    }
    // Pressing a layer of a multi-selection drags them all.
    const together = mode === "move" && several && selection.includes(id);
    if (!together) {
      onSelect(id);
    }
    e.currentTarget.focus();
    e.currentTarget.setPointerCapture(e.pointerId);
    const box = boxOf(page, id, index);
    const sheet = e.currentTarget.closest(".page-design__sheet");
    const group: Record<string, PageBox> = {};
    for (const [i, el] of elements.entries()) {
      if (together && el.id !== id && selection.includes(el.id)) {
        group[el.id] = boxOf(page, el.id, i);
      }
    }
    drag.current = {
      before: box,
      box,
      group,
      guides: NO_GUIDES,
      id,
      mode,
      scale: (sheet?.getBoundingClientRect().width ?? page.width) / page.width,
      snap: pageSnapIndex(
        elements.flatMap((el, i) =>
          el.id === id || el.id in group
            ? []
            : [{ ...pageElementBox(page, el, i), id: el.id }]
        ),
        page
      ),
      x: e.clientX,
      y: e.clientY,
    };
  };
  /** A handle of the box round a multi-selection: sizes them all. */
  const startScale = (
    e: PointerEvent<HTMLButtonElement>,
    handle: ResizeHandle
  ) => {
    if (e.button !== 0) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const from: Record<string, PageBox> = {};
    for (const [i, el] of elements.entries()) {
      if (selection.includes(el.id)) {
        from[el.id] = boxOf(page, el.id, i);
      }
    }
    const union = unionOf(Object.values(from));
    const sheet = e.currentTarget.closest(".page-design__sheet");
    drag.current = {
      before: union,
      box: union,
      group: {},
      guides: NO_GUIDES,
      id: SELECTION,
      mode: handle,
      scale: (sheet?.getBoundingClientRect().width ?? page.width) / page.width,
      scaling: from,
      snap: pageSnapIndex(
        elements.flatMap((el, i) =>
          el.id in from ? [] : [{ ...pageElementBox(page, el, i), id: el.id }]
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
    // The button came up where this handle never heard it: end here rather
    // than keep resizing with nothing held.
    if (e.pointerType === "mouse" && e.buttons === 0) {
      finish();
      return;
    }
    const gesture: Gesture = {
      alt: e.altKey,
      before: d.before,
      dx: (e.clientX - d.x) / d.scale,
      dy: (e.clientY - d.y) / d.scale,
      fullHeight: d.scaling ? false : fullHeight(d.id),
      // Holding ⌘ or Ctrl places freely, as on the board.
      options: { scale: e.metaKey || e.ctrlKey ? 0 : d.scale },
      page,
      shift: e.shiftKey,
      snap: d.snap,
    };
    const next =
      d.mode === "move" ? dragMove(gesture) : dragResize(gesture, d.mode);
    drag.current = {
      ...d,
      ...next,
      copy: d.mode === "move" && e.altKey && Boolean(onDuplicate),
    };
    setPreview(drag.current);
  };
  const finish = () => {
    const d = drag.current;
    drag.current = null;
    setPreview(null);
    if (d && d.box !== d.before) {
      const boxes = changed(d);
      if (d.copy && onDuplicate) {
        onDuplicate(boxes);
      } else {
        onBoxes(boxes);
      }
    }
  };
  const cancel = () => {
    drag.current = null;
    setPreview(null);
  };
  // A release must end the drag wherever it lands. The handle holds pointer
  // capture, but a layer redrawn under it (a shader resizing its canvas on
  // every move) can take that capture away, and the pointerup then goes to
  // the page: the corner stayed stuck to the mouse.
  const dragging = preview !== null;
  const endRef = useRef({ cancel, finish });
  endRef.current = { cancel, finish };
  useEffect(() => {
    if (!dragging) {
      return;
    }
    const up = () => endRef.current.finish();
    const stop = () => endRef.current.cancel();
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", stop);
    window.addEventListener("blur", up);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("blur", up);
    };
  }, [dragging]);
  const nudge = (e: KeyboardEvent, id: string) => {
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
    const by = e.shiftKey ? 10 : 1;
    const ids = selection.includes(id) ? selection : [id];
    const next: Record<string, PageBox> = {};
    for (const [i, el] of elements.entries()) {
      if (ids.includes(el.id)) {
        const box = boxOf(page, el.id, i);
        next[el.id] = roundBox({
          ...box,
          x: box.x + (direction[0] ?? 0) * by,
          y: box.y + (direction[1] ?? 0) * by,
        });
      }
    }
    onBoxes(next);
  };
  const hidden = new Set(page.interactions?.hidden);
  if (page.grid?.enabled) {
    return (
      <div className="page-builder__stage">
        <PageDesignView
          editing
          layerControl={(id, label) => (
            <button
              aria-label={`Select ${label}`}
              aria-pressed={selected === id}
              className="page-builder__grid-select"
              draggable
              onClick={() => onSelect(id)}
              onDoubleClick={() => onOpen?.(id)}
              onDragStart={(event) => {
                event.dataTransfer.setData(GRID_LAYER_TYPE, id);
                event.dataTransfer.effectAllowed = "move";
                onSelect(id);
              }}
              type="button"
            />
          )}
          page={filled}
          selectedChild={selectedRoot ? null : selected}
          stepIndex={stepIndex}
          zoom={zoom}
        />
      </div>
    );
  }
  const guides = preview?.guides ?? NO_GUIDES;
  return (
    <div className="page-builder__stage" ref={stageRef}>
      <PageDesignView
        editing
        markIds
        page={shown}
        selectedChild={selectedRoot ? null : selected}
        stepIndex={stepIndex}
        zoom={zoom}
      >
        {marquee.surface(
          elements.flatMap((el, i) =>
            hidden.has(el.id)
              ? []
              : [{ ...pageElementBox(shown, el, i), id: el.id }]
          )
        )}
        {elements.map((el, i) => {
          if (hidden.has(el.id)) {
            return null;
          }
          const box = pageElementBox(shown, el, i);
          const label = layerText(el) || el.kind;
          return (
            <Fragment key={el.id}>
              <button
                aria-label={`Move ${label}`}
                className="page-builder__move"
                data-move-id={el.id}
                onContextMenu={(e) => {
                  if (onMenu) {
                    e.preventDefault();
                    onMenu(el.id, { x: e.clientX, y: e.clientY });
                  }
                }}
                onDoubleClick={(e) => {
                  // Into a group: the layer under the pointer, as Framer
                  // drills in. A stateful component opens its variants.
                  // Again on a picked layer opens it: words to type.
                  const child = el.group?.stateful
                    ? null
                    : layerAt(e.currentTarget, el.id, e.clientX, e.clientY);
                  if (child && child !== selected) {
                    onSelect(child);
                  } else {
                    onOpen?.(child ?? el.id);
                  }
                }}
                onFocus={() => {
                  if (!selection.includes(el.id)) {
                    onSelect(el.id);
                  }
                }}
                onKeyDown={(e) => nudge(e, el.id)}
                onLostPointerCapture={finish}
                onPointerCancel={cancel}
                onPointerDown={(e) => start(e, el.id, i, "move")}
                onPointerEnter={(e) =>
                  hoverLayer(e.currentTarget, el.id, { canvas: false })
                }
                onPointerLeave={(e) => hoverLayer(e.currentTarget, null)}
                onPointerMove={move}
                onPointerUp={finish}
                style={grid.style(box)}
                type="button"
              />
              {selected === el.id && !several ? (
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
                      onLostPointerCapture={finish}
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
              {several && selection.includes(el.id) ? (
                <div
                  className="page-builder__selection"
                  data-also=""
                  style={grid.style(box)}
                />
              ) : null}
            </Fragment>
          );
        })}
        {several ? (
          <SelectionBox
            box={unionOf(
              elements.flatMap((el, i) =>
                selection.includes(el.id) && !hidden.has(el.id)
                  ? [pageElementBox(shown, el, i)]
                  : []
              )
            )}
            end={{ cancel, finish, move }}
            grid={grid}
            onStart={startScale}
            size={preview?.scaling ? preview.box : null}
          />
        ) : null}
        <PageGuides
          guides={guides}
          page={page}
          source={preview?.copy ? preview.before : undefined}
        />
        {editing && onEdited ? (
          <PageTextEdit
            id={editing.id}
            key={editing.id}
            kind={editing.kind}
            onDone={onEdited}
            page={page}
            text={editing.text}
          />
        ) : null}
        {preview ? null : (
          <PageMeasure
            elements={elements}
            page={shown}
            selected={selected}
            surface={stageRef}
          />
        )}
      </PageDesignView>
    </div>
  );
}
