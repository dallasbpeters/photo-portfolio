import {
  type PointerEvent as ReactPointerEvent,
  useRef,
  useState,
} from "react";
import { sizeFromTitle } from "../../../config/adLayout";
import { stackHolding } from "../../../config/stackLayout";
import type { BoardItem } from "../../types";
import { sizedByHand } from "../stack/stackCommands";
import { GroupOutline, LayerBody } from "./ArtboardLayers";
import type { Box } from "./creativeModel";
import { FrameGuides } from "./FrameGuides";
import { opacityCss } from "./layerOpacity";
import { pickTarget, usePickLevel } from "./pickLevel";
import { type ResizeDrag, resizeStep } from "./resize";
import { dragAngle, rotateCss, rotationOf, toLocal } from "./rotate";
import { type Handle, SelectionBox } from "./SelectionBox";
import { unionOf } from "./selection";
import { type Guides, skipsSnap, snapMove } from "./snap";
import { widthSetBy } from "./textFit";
import { useArtboardZoom } from "./useArtboardZoom";
import { released, useGroupDrag } from "./useGroupDrag";
import { useVisibleEdges } from "./visibleEdges";
import { ZoomBar } from "./ZoomBar";
import "../itemBodies.css";

/**
 * The artboard: the frame at a size that fits the screen, its layers drawn
 * the way the board draws them, and the handles for moving and resizing.
 *
 * Everything is laid out in canvas units inside one scaled box, so a layer
 * here is pixel-for-pixel the layer on the board.
 */

const SNAP_PX = 6;

type Drag =
  | {
      id: string;
      kind: "move";
      origin: Box;
      /** Pressed inside the selection: a click without a drag selects what's on top. */
      passThrough: boolean;
      startX: number;
      startY: number;
    }
  | ResizeDrag
  | {
      /** The selection's centre on screen, which the angle turns about. */
      center: { x: number; y: number };
      id: string;
      kind: "rotate";
      origin: Box;
      originAngle: number;
      startX: number;
      startY: number;
    };

export interface ArtboardProps {
  editingId: string | null;
  frame: BoardItem;
  layers: BoardItem[];
  onCommit: (id: string, patch: Partial<BoardItem>) => void;
  /** Several layers' changes as one step (a group move). */
  onCommitMany: (patches: Map<string, Partial<BoardItem>>) => void;
  /** ⌥-drag: copies of these layers, moved by this much; the originals stay. */
  onCopyMoved: (ids: string[], dx: number, dy: number) => void;
  onDropFiles?: (files: File[], point: { x: number; y: number }) => void;
  onEditText: (id: string | null) => void;
  /** A double-click on a component opens its layers to edit (useComponents). */
  onOpenComponent?: (item: BoardItem) => void;
  /** Picks a layer; `additive` (Shift or ⌘) adds or removes it instead. */
  onSelect: (id: string | null, additive?: boolean) => void;
  onSelectMany: (ids: string[]) => void;
  onTextChange: (id: string, body: string) => void;
  selectedIds: string[];
  /** Opens an SVG layer in the SVG editor; undefined for any other layer. */
  svgEditorFor?: (item: BoardItem) => (() => void) | undefined;
  textRef: (id: string, el: HTMLElement | null) => void;
}

const boxOf = (item: BoardItem): Box => ({
  height: item.height,
  width: item.width,
  x: item.x,
  y: item.y,
});

export function Artboard({
  editingId,
  frame,
  layers,
  onCommit,
  onDropFiles,
  onEditText,
  onOpenComponent,
  svgEditorFor,
  onCommitMany,
  onCopyMoved,
  onSelect,
  onSelectMany,
  onTextChange,
  selectedIds,
  textRef,
}: ArtboardProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const selectedId = selectedIds.length === 1 ? (selectedIds[0] ?? null) : null;
  const view = useArtboardZoom(stageRef, frame);
  const { scale } = view;
  const edges = useVisibleEdges(boardRef, layers, scale);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [live, setLive] = useState<{
    box: Box;
    fontSize: number | null;
    rotation?: number;
  } | null>(null);
  const [guides, setGuides] = useState<Guides>({ x: [], y: [] });
  // The layer covering the whole frame at the back: drags from it select.
  const [bottom] = layers;
  const background =
    bottom &&
    bottom.x <= frame.x &&
    bottom.y <= frame.y &&
    bottom.x + bottom.width >= frame.x + frame.width &&
    bottom.y + bottom.height >= frame.y + frame.height
      ? bottom
      : null;
  const [pickLevel, setPickLevel] = usePickLevel();
  /** What a click on this layer picks: it, or the auto layout around it. */
  const pickOf = (item: BoardItem): BoardItem => {
    const id = pickTarget(layers, item.id, selectedIds, pickLevel);
    return layers.find((l) => l.id === id) ?? item;
  };
  const group = useGroupDrag({
    backgroundId: background?.id ?? null,
    boardRef,
    frame,
    layers,
    onCommitMany,
    onCopyMoved,
    onSelectMany,
    scale,
    selectedIds,
    snapPx: SNAP_PX,
  });

  /**
   * A press that only picks (true): Shift or ⌘ adds the layer to the
   * selection or takes it out; a press on the frame's background (not
   * already picked) draws a selection box, and a click without dragging picks
   * the background.
   */
  const pressPicks = (
    e: ReactPointerEvent,
    item: BoardItem,
    passThrough: boolean
  ): boolean => {
    const modified = e.shiftKey || e.metaKey;
    if (
      item.id === background?.id &&
      !selectedIds.includes(item.id) &&
      !modified
    ) {
      group.startMarquee(e, item.id);
      return true;
    }
    if (!passThrough && modified) {
      e.stopPropagation();
      e.preventDefault();
      onSelect(item.id, true);
      return true;
    }
    return false;
  };

  const begin = (
    e: ReactPointerEvent,
    pressed: BoardItem,
    handle: Handle | "rotate" | null,
    passThrough = false
  ) => {
    const item = handle === null && !passThrough ? pickOf(pressed) : pressed;
    if (e.button !== 0 || editingId === item.id) {
      return;
    }
    if (handle === null && pressPicks(e, item, passThrough)) {
      return;
    }
    // A press on any layer of a multiple selection moves them all.
    if (
      handle === null &&
      selectedIds.length > 1 &&
      selectedIds.includes(item.id)
    ) {
      group.startGroup(e);
      return;
    }
    e.stopPropagation();
    e.preventDefault();
    onSelect(item.id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const common = {
      id: item.id,
      origin: boxOf(item),
      startX: e.clientX,
      startY: e.clientY,
    };
    if (handle === "rotate") {
      const rect = (e.currentTarget as HTMLElement)
        .closest("[data-selection]")
        ?.getBoundingClientRect();
      setDrag({
        ...common,
        center: rect
          ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
          : { x: e.clientX, y: e.clientY },
        kind: "rotate",
        originAngle: rotationOf(item),
      });
      return;
    }
    setDrag(
      handle
        ? { ...common, handle, kind: "resize", originFont: item.fontSize }
        : { ...common, kind: "move", passThrough }
    );
  };

  const move = (e: ReactPointerEvent) => {
    if (group.move(e) || !drag) {
      return;
    }
    // Let go outside the window: finish where it was, don't stay attached.
    if (released(e)) {
      end(e);
      return;
    }
    if (drag.kind === "rotate") {
      const rotation = dragAngle(
        drag.center,
        { x: drag.startX, y: drag.startY },
        { x: e.clientX, y: e.clientY },
        drag.originAngle,
        e.shiftKey
      );
      setLive({ box: drag.origin, fontSize: null, rotation });
      return;
    }
    const dx = (e.clientX - drag.startX) / scale;
    const dy = (e.clientY - drag.startY) / scale;
    // What's drawn lines up, not the boxes (visibleEdges.ts).
    const others = layers.filter((l) => l.id !== drag.id).map(edges.boxOf);
    const self = layers.find((l) => l.id === drag.id);
    const inset = self ? edges.insetsOf(self) : null;
    const threshold = SNAP_PX / scale;
    if (drag.kind === "move") {
      const raw = {
        ...drag.origin,
        x: drag.origin.x + dx,
        y: drag.origin.y + dy,
      };
      const snapped = skipsSnap(e)
        ? { box: raw, guides: { x: [], y: [] } }
        : snapMove(raw, frame, others, threshold, inset);
      // Free to leave the artboard: that's how a layer is pulled out of the
      // design, quietly, like Figma; ⌘Z brings it back.
      setLive({ box: snapped.box, fontSize: null });
      setGuides(snapped.guides);
      return;
    }
    // A turned layer resizes along its own sides.
    const local = toLocal(dx, dy, self ? rotationOf(self) : 0);
    const step = resizeStep(drag, self, {
      alt: skipsSnap(e),
      dx: local.dx,
      dy: local.dy,
      frame,
      // In an auto layout the stack sizes the text; its type never scales.
      inStack: stackHolding(layers, drag.id) !== null,
      inset,
      others,
      shift: e.shiftKey,
      threshold,
    });
    setLive({ box: step.box, fontSize: step.fontSize });
    setGuides(step.guides);
  };

  /** The layer drawn on top at a point, other than the selected one. */
  const layerUnder = (x: number, y: number): string | null => {
    for (const el of document.elementsFromPoint(x, y)) {
      const id = (el as HTMLElement)
        .closest?.("[data-layer-id]")
        ?.getAttribute("data-layer-id");
      if (id && id !== selectedId) {
        return id;
      }
    }
    return null;
  };

  /** A stack resized by hand keeps that size (stack/stackCommands.ts). */
  const stackResize = (d: Drag, box: Box): Partial<BoardItem> => {
    const item = layers.find((l) => l.id === d.id);
    return d.kind === "resize" && item ? sizedByHand(item, box) : {};
  };

  /** A move or resize lands; a ⌥-move drops a copy there instead. */
  const commitBox = (
    d: Drag,
    l: { box: Box; fontSize: number | null },
    copy: boolean
  ) => {
    const { box, fontSize } = l;
    if (d.kind === "move" && copy) {
      onCopyMoved(
        [d.id],
        Math.round(box.x - d.origin.x),
        Math.round(box.y - d.origin.y)
      );
      return;
    }
    onCommit(d.id, {
      height: Math.round(box.height),
      width: Math.round(box.width),
      x: Math.round(box.x),
      y: Math.round(box.y),
      ...(fontSize === null ? {} : { fontSize }),
      ...widthSetBy(d, box, layers),
      ...stackResize(d, box),
    });
  };

  const end = (e: ReactPointerEvent) => {
    if (group.end(e)) {
      return;
    }
    const still =
      Math.abs(e.clientX - (drag?.startX ?? e.clientX)) < 3 &&
      Math.abs(e.clientY - (drag?.startY ?? e.clientY)) < 3;
    if (drag?.kind === "move" && drag.passThrough && still) {
      // A click inside the selection, not a drag: whatever is drawn on top
      // gets it, as in a design tool.
      const under = layerUnder(e.clientX, e.clientY);
      if (under) {
        onSelect(pickTarget(layers, under, selectedIds, pickLevel));
      }
    } else if (drag?.kind === "rotate" && live?.rotation !== undefined) {
      onCommit(drag.id, { rotation: live.rotation });
    } else if (drag && live) {
      commitBox(drag, live, e.altKey && !still);
    }
    setDrag(null);
    setLive(null);
    setGuides({ x: [], y: [] });
    edges.reset();
  };

  const selected = layers.find((l) => l.id === selectedId);
  const liveSelected = selected && drag?.id === selected.id ? live?.box : null;
  const selectedBox = selected ? (liveSelected ?? boxOf(selected)) : null;
  const angleOf = (item: BoardItem) =>
    drag?.id === item.id && live?.rotation !== undefined
      ? live.rotation
      : rotationOf(item);

  return (
    <div className="creative__viewport">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the stage receives pointer presses (to deselect) and file drops, like the board surface */}
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: same */}
      <div
        className="creative__stage"
        onDragOver={(e) => {
          if (onDropFiles && e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
          }
        }}
        onDrop={(e) => {
          const files = Array.from(e.dataTransfer.files);
          if (!(onDropFiles && files.length > 0)) {
            return;
          }
          e.preventDefault();
          onDropFiles(files, {
            x: frame.x + frame.width / 2,
            y: frame.y + frame.height / 2,
          });
        }}
        onPointerDown={(e) => {
          // A right-click keeps the selection: its menu acts on all of it.
          if (e.button !== 0) {
            return;
          }
          onSelect(null);
          onEditText(null);
          // Dragging from around the artboard draws a selection box too.
          group.startMarquee(e);
        }}
        ref={stageRef}
      >
        <div className="creative__fit" style={view.fitStyle}>
          <div
            className="creative__board"
            onPointerCancel={end}
            onPointerDown={(e) => group.startMarquee(e)}
            onPointerMove={move}
            onPointerUp={end}
            ref={boardRef}
            style={{
              height: frame.height,
              transform: `scale(${scale})`,
              width: frame.width,
            }}
          >
            {layers.map((item) => {
              const isLive = drag?.id === item.id && live;
              const box =
                group.shownBox(item) ?? (isLive ? live.box : boxOf(item));
              const shown =
                isLive && live.fontSize !== null
                  ? { ...item, fontSize: live.fontSize }
                  : item;
              const isSelected = selectedIds.includes(item.id);
              return (
                // biome-ignore lint/a11y/noStaticElementInteractions: a layer is a pointer target on a canvas; the layers list is its keyboard route
                // biome-ignore lint/a11y/noNoninteractiveElementInteractions: same
                <div
                  className={
                    isSelected
                      ? "creative__layer creative__layer--selected"
                      : "creative__layer"
                  }
                  data-layer-id={item.id}
                  key={item.id}
                  onDoubleClick={() => {
                    if (item.kind === "text" || item.kind === "note") {
                      onEditText(item.id);
                    } else if (item.kind === "component") {
                      onOpenComponent?.(item);
                    } else {
                      // An SVG opens in the SVG editor, over itself.
                      svgEditorFor?.(item)?.();
                    }
                  }}
                  onPointerDown={(e) => begin(e, item, null)}
                  style={{
                    height: box.height,
                    left: box.x - frame.x,
                    opacity: opacityCss(item),
                    top: box.y - frame.y,
                    transform: rotateCss(angleOf(item)),
                    width: box.width,
                  }}
                >
                  <LayerBody
                    editing={editingId === item.id}
                    item={{ ...shown, height: box.height, width: box.width }}
                    onDone={() => onEditText(null)}
                    onFit={
                      isLive ? undefined : (patch) => onCommit(item.id, patch)
                    }
                    onTextChange={(body) => onTextChange(item.id, body)}
                    textRef={(el) => textRef(item.id, el)}
                    textRefFor={textRef}
                  />
                </div>
              );
            })}
            {selected && selectedBox && editingId !== selected.id ? (
              <SelectionBox
                box={selectedBox}
                frame={frame}
                onBegin={(e, handle) =>
                  begin(e, selected, handle, handle === null)
                }
                onDoubleClick={() => {
                  if (selected.kind === "text" || selected.kind === "note") {
                    onEditText(selected.id);
                  } else if (selected.kind === "component") {
                    onOpenComponent?.(selected);
                  } else {
                    svgEditorFor?.(selected)?.();
                  }
                }}
                rotation={angleOf(selected)}
                scale={scale}
              />
            ) : null}
            {selectedIds.length > 1 ? (
              <GroupOutline
                box={unionOf(
                  layers
                    .filter((l) => selectedIds.includes(l.id))
                    .map((l) => group.shownBox(l) ?? boxOf(l))
                )}
                frame={frame}
                onScale={group.startScale}
                scale={scale}
              />
            ) : null}
            {group.marquee ? (
              <span
                className="creative__marquee"
                style={{
                  height: group.marquee.height,
                  left: group.marquee.x - frame.x,
                  top: group.marquee.y - frame.y,
                  width: group.marquee.width,
                }}
              />
            ) : null}
            {[...guides.x, ...group.guides.x].map((x) => (
              <span
                className="creative__guide creative__guide--v"
                key={`x${x}`}
                style={{ left: x - frame.x, ["--s" as string]: scale }}
              />
            ))}
            {[...guides.y, ...group.guides.y].map((y) => (
              <span
                className="creative__guide creative__guide--h"
                key={`y${y}`}
                style={{ top: y - frame.y, ["--s" as string]: scale }}
              />
            ))}
          </div>
          <FrameGuides frame={frame} onCommit={onCommit} scale={scale} />
        </div>
      </div>
      <ZoomBar onPick={setPickLevel} pick={pickLevel} view={view} />
    </div>
  );
}

/**
 * The size readout in the editor title. In a component's own screen it is the
 * artboard's editable width and height; on a normal frame it is the frame's
 * fixed size, as before.
 *
 * The artboard is the working surface the component is drawn on. Resizing it
 * gives more room round the component. It does not change the saved component —
 * the component's size follows its layers.
 */
export function ArtboardSize({
  componentScreen,
  frame,
  items,
  onChange,
}: {
  componentScreen: string | undefined;
  frame: BoardItem;
  items: BoardItem[];
  onChange: (next: BoardItem[]) => void;
}) {
  if (!componentScreen) {
    const size = sizeFromTitle(frame.body);
    return size ? (
      <span>
        {size.w}×{size.h}px
      </span>
    ) : null;
  }
  const resize = (next: { height?: number; width?: number }) =>
    onChange(
      items.map((item) => (item.id === frame.id ? { ...item, ...next } : item))
    );
  const clamp = (value: string) => Math.max(50, Math.round(Number(value) || 0));
  return (
    <span className="creative__artboard-size">
      <label className="creative__artboard-field">
        W
        <input
          aria-label="Artboard width"
          className="creative__artboard-input"
          min={50}
          onChange={(e) => resize({ width: clamp(e.target.value) })}
          type="number"
          value={Math.round(frame.width)}
        />
      </label>
      <label className="creative__artboard-field">
        H
        <input
          aria-label="Artboard height"
          className="creative__artboard-input"
          min={50}
          onChange={(e) => resize({ height: clamp(e.target.value) })}
          type="number"
          value={Math.round(frame.height)}
        />
      </label>
    </span>
  );
}
