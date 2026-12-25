import { HugeiconsIcon } from "@hugeicons/react";
import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import { type RefObject, useEffect, useRef } from "react";
import type { BoardItem } from "../types";
import { BoardToolBar } from "./BoardToolBar";
import { openerOf } from "./components/BoardComponentMaker";
import { useComponentVersion } from "./components/store";
import { boardItemBoxCss } from "./creative/layerBox";
import { opacityCss } from "./creative/layerOpacity";
import { shadowStyle } from "./creative/layerShadow";
import { useFitText } from "./creative/useFitText";
import type { ResizeHandle } from "./geometry/alignmentGuides";
import { nearestInput } from "./geometry/portGeometry";
import { isPrimaryPress } from "./geometry/primaryPress";
import { fitsContent, useAutoHeight } from "./hooks/useAutoHeight";
import { INV_SCALE_VAR } from "./hooks/useCanvasViewport";
import { itemBoxClassName } from "./itemBodies";
import { KindTools } from "./KindTools";
import { ItemContent } from "./nodes/ItemContent";
import { PortHandles } from "./PortHandles";
import { ResizeHandles } from "./ResizeHandles";
import type { BoardTools } from "./tools/useBoardTools";
import "./BoardItemView.css";

/**
 * Where a selected item sits while its chrome is open.
 *
 * Above any stored `z`, which the API bounds at 9999 (see `parseIncomingItem`),
 * and below the canvas's own overlays — the guides and the marquee sit at 9999
 * and should stay visible over a selected item.
 */
const CHROME_STACK = 9998;

/**
 * Where an item sits in the stack: its own place; the front while it holds
 * the chrome; or, a filter layer over the selected picture, just above it,
 * so the filter stays in view while the picture is worked on.
 */
const zIndexOf = (chromeOnTop: boolean, liftOver: boolean, z: number) => {
  if (liftOver) {
    return CHROME_STACK + 1;
  }
  return chromeOnTop ? CHROME_STACK : z + 1;
};

const CHROME_SCALE = { transform: `scale(var(${INV_SCALE_VAR}, 1))` };

/**
 * Everything the item needs to take part in a wire drag.
 *
 * Passed as one object rather than five props because it is one concern, and
 * because it is absent as a unit: a published board has no wiring at all.
 */
export interface PortHandlers {
  canDropOn: (itemId: string, portKey: string) => boolean;
  isDragging: boolean;
  onPortDown: (
    itemId: string,
    portKey: string,
    screen: { x: number; y: number }
  ) => void;
  onPortEnter: (itemId: string, portKey: string) => void;
  onPortLeave: (itemId: string, portKey: string) => void;
}

interface BoardItemViewProps {
  /** Open comments pinned to this item, for the badge. */
  commentCount?: number;
  /** True when an operation node's prompt arrives down a wire. */
  hasWiredPrompt?: boolean;
  /** How many pictures are wired into this item's image input. */
  imageCount?: number;
  /** A picture wired into this item's image input, if it has one. */
  imageUrl?: string | null;
  index: number;
  /**
   * Set when it sits in a design frame: drawn clipped to it (frameLock.ts).
   * The design frame itself gets one too (isFrame), only for the double-click.
   */
  inFrame?: { clipPath: string | null; isFrame?: boolean; open?: () => void };
  /** True while this item's text is being typed into. */
  isEditing: boolean;
  isSelected: boolean;
  /**
   * True when this is the *only* thing selected.
   *
   * The text panel needs it: one panel per item would be a wall of controls
   * over a multi-selection, and a single panel editing one of several would be
   * worse — you would not find out which until later.
   */
  isSoleSelected?: boolean;
  item: BoardItem;
  /** A filter layer over the selected picture: shown above it, click-through. */
  liftOver?: boolean;
  /** Enters text editing — a second click, or a double click. */
  onBeginEdit: () => void;
  /** Stops a run in flight. */
  onCancel?: () => void;
  /** Called on a click when the board is in comment-targeting mode. */
  onCommentTarget?: () => void;
  onConfigChange?: (config: Record<string, unknown>) => void;
  onDelete: () => void;
  onEditBody: (body: string) => void;
  /** Opens the manual editor on this item, when there is a board to save to. */
  onEditManually?: () => void;
  onOpenInEditor?: (itemId: string) => void;
  /** Writes any field of this item back — how the text panel saves. */
  onPatch: (patch: Partial<BoardItem>) => void;
  onRemoveVersion?: (index: number) => void;
  /** Swaps this item for several in its place (a vector shape ungrouped). */
  onReplace?: (items: BoardItem[]) => void;
  onResizeStart: (
    index: number,
    clientX: number,
    clientY: number,
    handle: ResizeHandle
  ) => void;
  onRun?: (force: boolean) => void;
  onSelect: (
    index: number,
    clientX: number,
    clientY: number,
    additive: boolean
  ) => void;
  onSendVersions?: () => void;
  /** What a node computes from its inputs, for the kinds that show it. */
  outputText?: string | null;
  ports?: PortHandlers;
  /** The pictures a Batch node is holding, so it can list them. */
  previewImages?: string[];
  /** Viewing a published board: no controls at all, not merely disabled ones. */
  readOnly?: boolean;
  /** Generations one press of Run buys. Shown on the node; see runPlanFor. */
  runs?: number;
  /** Current zoom, so chrome can cancel it out and stay a constant size. */
  scale: number;
  /** Runs tools on this item. One object: the bar needs both halves. */
  tools?: BoardTools;
  /** The rows a List node's Fill input is offering, so it can fill itself. */
  wiredItems?: readonly string[];
  /** The words arriving on this item's prompt input, if any. */
  wiredPrompt?: string | null;
}

/**
 * Keeps the caret in the item's field whenever editing begins.
 *
 * Entering edit mode has to move focus as well as unlock the field; without
 * this, double-clicking a note made it editable but keystrokes went nowhere.
 */
function useEditingCaret(
  isEditing: boolean
): RefObject<HTMLTextAreaElement | null> {
  const fieldRef = useRef<HTMLTextAreaElement | null>(null);

  // Deferred by a frame on purpose. Double-click is how you enter editing, and
  // the browser follows it by selecting the word under the pointer — so placing
  // the caret synchronously loses to that, and the first keystroke replaces a
  // word instead of appending. Running after the native selection wins.
  useEffect(() => {
    if (!isEditing) {
      return;
    }
    // Focus at once, so a keystroke arriving before the next frame still
    // reaches the field rather than the document.
    fieldRef.current?.focus();

    const frame = requestAnimationFrame(() => {
      const field = fieldRef.current;
      field?.focus();
      const caret = field?.value.length ?? 0;
      field?.setSelectionRange(caret, caret);
    });
    return () => cancelAnimationFrame(frame);
  }, [isEditing]);

  return fieldRef;
}

/**
 * Makes the whole item body a drop target for its nearest input port.
 *
 * While a wire is being dragged, landing a connection should not demand a
 * 14-pixel aim at the port circle — the friction that made rewiring a node
 * that already had a connection a matter of luck. The exact port buttons still
 * win when the pointer is over one; this only claims the spaces between them.
 */
function useNearestInputDrop(
  item: BoardItem,
  scale: number,
  ports?: PortHandlers
) {
  const hoveredInput = useRef<string | null>(null);
  const handleDragHover = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!ports?.isDragging) {
      return;
    }
    // A port button is an exact target; the body only claims the spaces
    // between them, so an overlapping row of inputs cannot argue with itself.
    if ((e.target as Element).closest("[data-port]")) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const px = item.x + (e.clientX - rect.left) / scale;
    const py = item.y + (e.clientY - rect.top) / scale;
    const nearest = nearestInput(item, px, py);
    if (nearest && nearest !== hoveredInput.current) {
      hoveredInput.current = nearest;
      ports.onPortEnter(item.id, nearest);
    }
  };
  const handleDragLeave = () => {
    if (!ports?.isDragging) {
      return;
    }
    if (hoveredInput.current !== null) {
      ports.onPortLeave(item.id, hoveredInput.current);
      hoveredInput.current = null;
    }
  };
  return { handleDragHover, handleDragLeave };
}

type PointerDownRules = Pick<
  BoardItemViewProps,
  | "index"
  | "isEditing"
  | "isSelected"
  | "onBeginEdit"
  | "onCommentTarget"
  | "onSelect"
> & { isWritable: boolean };

/**
 * The press that picks an item up — and the several cases where it must not.
 *
 * Each refusal has its own reason, spelled out below; together they were long
 * enough to bury the markup they were written inside.
 */
function itemPointerDown({
  index,
  isEditing,
  isSelected,
  isWritable,
  onBeginEdit,
  onCommentTarget,
  onSelect,
}: PointerDownRules) {
  return (e: React.PointerEvent<HTMLDivElement>) => {
    // Only the primary button picks an item up. A right-click emits
    // pointerdown too, and letting it begin a drag meant the context menu
    // opened over a gesture holding everyone's old positions — which were
    // written back the moment it ended, undoing whatever the menu had just
    // done. The press still passes through, so the menu sees the selection.
    if (!isPrimaryPress(e)) {
      return;
    }
    // Comment targeting: the press belongs to the item, not to a pan —
    // without stopping it the canvas would read it as panning and the
    // click that aims the comment would never fire.
    if (onCommentTarget) {
      e.stopPropagation();
      return;
    }
    // While editing, the press belongs to the field — placing a caret or
    // selecting text must not start a drag, and must not reach the
    // background handler, which would clear the selection and pan.
    if (isEditing) {
      e.stopPropagation();
      return;
    }
    // Cmd, not shift: shift pans the board now, and one press cannot do both.
    onSelect(index, e.clientX, e.clientY, e.metaKey);
    // Already selected, so this is the second press: start typing.
    if (isWritable && isSelected) {
      onBeginEdit();
    }
  };
}

/** Content of a design frame is styled as such; the frame itself is not. */
/** An item's wiring dots: none for a layer inside a designed frame. */
const portsShown = (
  ports: PortHandlers | undefined,
  inFrame: BoardItemViewProps["inFrame"]
): PortHandlers | undefined =>
  inFrame && !inFrame.isFrame ? undefined : ports;

/** A frame's item opens the frame; a copy of a component, its screen. */
const doubleClickOf = (
  item: BoardItem,
  inFrame: BoardItemViewProps["inFrame"]
) => inFrame?.open ?? openerOf(item);

const inFrameClass = (inFrame: BoardItemViewProps["inFrame"]): string =>
  inFrame && !inFrame.isFrame ? "board-item--in-frame" : "";

/** One item on the board. */
export function BoardItemView({
  hasWiredPrompt = false,
  imageCount,
  imageUrl,
  onCancel,
  onRemoveVersion,
  onSendVersions,
  outputText,
  previewImages,
  wiredItems,
  wiredPrompt,
  index,
  isEditing,
  isSelected,
  isSoleSelected = false,
  onEditManually,
  onOpenInEditor,
  runs,
  tools,
  onBeginEdit,
  item,
  onConfigChange,
  onDelete,
  onEditBody,
  onPatch,
  onReplace,
  onResizeStart,
  onRun,
  onSelect,
  ports,
  readOnly = false,
  scale,
  commentCount = 0,
  inFrame,
  liftOver = false,
  onCommentTarget,
}: BoardItemViewProps) {
  // Drawn again when a component loads: a Note, Image or Drawing node takes
  // the node look (itemBoxClassName) only once its component is known.
  useComponentVersion();
  const isNote = item.kind === "note";
  const isText = item.kind === "text";
  // An operation node is never typed into directly — its settings are its own
  // fields, handled inside OpNodeView.
  const isWritable = isNote || isText;
  /**
   * True while this item carries chrome that must not be covered.
   *
   * A frame is excluded: it is a backdrop by definition, and lifting one over
   * the items sitting on it would make them unclickable — the exact bug the
   * negative z-index below exists to prevent.
   */
  const chromeOnTop = isSoleSelected && !readOnly && item.kind !== "frame";

  // Controls live inside the scaled canvas, so without this they would grow and
  // shrink with the zoom — unusably small when zoomed out to see the whole
  // board, absurd when zoomed in. Cancelling the scale keeps them thumb-sized
  // at every zoom level.
  // From the layer's own variable, not this render's zoom: the view moves
  // without a render mid-gesture (useCanvasViewport's glide), and the chrome
  // has to keep its size while it does.
  const chromeScale = CHROME_SCALE;

  // Handed to the text panel, which reads this box's position off the DOM to
  // decide whether it fits above the item. The canvas viewport lives in a ref
  // so that panning does not re-render, so there is nothing else to ask.
  const boxRef = useAutoHeight(item, readOnly, onPatch);

  const fieldRef = useEditingCaret(isEditing);
  // A text set to fit its words (always, inside an auto layout) resizes its
  // box here as it does in the frame editor, so it never hangs out.
  useFitText(fieldRef, item, isWritable && !readOnly ? onPatch : undefined);

  const { handleDragHover, handleDragLeave } = useNearestInputDrop(
    item,
    scale,
    ports
  );

  const shownPorts = portsShown(ports, inFrame);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the board is a canvas of individually addressable items; the click only matters in comment mode
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: same — the click aims a comment at the item, and the drag already uses pointer events the same way
    // biome-ignore lint/a11y/useKeyWithClickEvents: same — an item is a canvas surface, not a button
    <div
      // Joined rather than spliced into a template: Biome's class sorting trims
      // a leading space off a class string, which glued this one onto the
      // class before it and switched off every in-frame style.
      className={[
        itemBoxClassName(item, isSelected),
        inFrameClass(inFrame),
      ].join(" ")}
      onClick={
        onCommentTarget
          ? (e) => {
              e.stopPropagation();
              onCommentTarget();
            }
          : undefined
      }
      onDoubleClick={doubleClickOf(item, inFrame)}
      onPointerDown={itemPointerDown({
        index,
        isEditing,
        isSelected,
        isWritable,
        onBeginEdit,
        onCommentTarget,
        onSelect,
      })}
      onPointerLeave={handleDragLeave}
      onPointerMove={handleDragHover}
      ref={boxRef}
      style={{
        clipPath: inFrame?.clipPath ?? undefined,
        height: fitsContent(item, readOnly) ? "auto" : item.height,
        left: item.x,
        opacity: opacityCss(item),
        // Its drop shadow, set from the Shadow panel (creative/layerShadow).
        ...shadowStyle(item),
        // Its border and padding, from the frame editor (creative/layerBox).
        ...boardItemBoxCss(item),
        // A filter layer lifted over its selected picture lets the picture's
        // handles and bar be used through it.
        pointerEvents: liftOver ? "none" : undefined,
        top: item.y,
        // Turned about its centre; x, y and size stay the upright box.
        transform: item.rotation ? `rotate(${item.rotation}deg)` : undefined,
        width: item.width,
        // A frame is a backdrop: below everything so items on it stay
        // clickable, and below the wires too, hence negative — at zero it tied
        // with the wire layer and won on DOM order, swallowing the clicks meant
        // for a wire, so a node inside a frame could not be disconnected.
        //
        // The item holding the chrome comes to the front while it holds it. A
        // panel is a child of the item and cannot escape its parent's place in
        // the stack, so a neighbour with a higher `z` drew over the tool bar
        // whatever z-index the bar used. Raising the *item* is the only thing
        // that works, and only while the chrome shows: `item.z` is untouched.
        zIndex: zIndexOf(chromeOnTop, liftOver, item.z),
      }}
    >
      <ItemContent
        chromeScale={chromeScale}
        fieldRef={fieldRef}
        hasWiredPrompt={hasWiredPrompt}
        imageCount={imageCount}
        imageUrl={imageUrl}
        isEditing={isEditing}
        isSelected={isSelected}
        item={item}
        onCancel={onCancel}
        onConfigChange={onConfigChange}
        onEditBody={onEditBody}
        onRemoveVersion={onRemoveVersion}
        onRun={onRun}
        onSendVersions={onSendVersions}
        outputText={outputText}
        previewImages={previewImages}
        readOnly={readOnly}
        runs={runs}
        wiredItems={wiredItems}
        wiredPrompt={wiredPrompt}
      />

      {/* Absent as a unit on a published board, which has no wiring at all. */}
      {/* A layer inside a designed frame is part of the frame: it can't be
          picked on its own, so it can't be wired on its own either. Its dots
          sat over the frame's, and a wire dragged from one carried that one
          picture instead of the whole design. */}
      {shownPorts ? (
        <PortHandles handlers={shownPorts} item={item} scale={scale} />
      ) : null}

      {/* Revealed on hover, and kept visible while selected so it does not
          vanish mid-interaction on a touch screen, which has no hover. Absent
          entirely when viewing: the API refuses the call anyway, but offering a
          control that cannot work is its own bug. */}
      {readOnly ? null : (
        <button
          aria-label="Remove from board"
          className={`board-item__delete ${
            isSelected ? "board-item__delete--shown" : ""
          }`}
          onClick={onDelete}
          onPointerDown={(e) => e.stopPropagation()}
          style={chromeScale}
          type="button"
        >
          <HugeiconsIcon icon={Delete02Icon} size={14} />
        </button>
      )}

      {/* Text has its own panel, below; everything else gets the tools. */}
      {isSoleSelected && !(isWritable || readOnly) && tools ? (
        <BoardToolBar
          anchor={boxRef}
          chromeScale={chromeScale}
          isRunning={tools.isRunning(item.id)}
          item={item}
          onEditManually={onEditManually}
          onOpenInEditor={onOpenInEditor}
          onPatch={onPatch}
          onRun={(tool, prompt, config) =>
            tools.run(item, tool, prompt, config)
          }
        />
      ) : null}

      <KindTools
        anchor={boxRef}
        chromeScale={chromeScale}
        item={item}
        on={isSoleSelected && !readOnly}
        onPatch={onPatch}
        onReplace={onReplace}
        writable={isWritable}
      />

      {isSelected && !readOnly ? (
        <ResizeHandles
          chromeScale={chromeScale}
          onStart={(handle, clientX, clientY) =>
            onResizeStart(index, clientX, clientY, handle)
          }
        />
      ) : null}

      {/* Open comments pinned to this item: the count, so a visitor can see at
          a glance what has feedback on it. */}
      {commentCount > 0 ? (
        <span className="board-item__comment-count">{commentCount}</span>
      ) : null}
    </div>
  );
}
