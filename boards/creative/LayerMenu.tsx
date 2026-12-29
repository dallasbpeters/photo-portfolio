import { HugeiconsIcon } from "@hugeicons/react";
import LayoutTwoRowIcon from "@hugeicons-pro/core-stroke-standard/LayoutTwoRowIcon";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  PencilLine,
  Sparkle,
  Spline,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { isVisitorText } from "../../config/visitorText";
import type { BoardItem } from "../../types";
import { useAnchoredPanel } from "../hooks/useAnchoredPanel";
import { BrandImageRow } from "../panels/BrandImageRow";
import { type Command, formatKeys } from "../shortcuts/keys";
import { isStack } from "../stack/stackCommands";
import "./LayerMenu.css";

/**
 * The frame editor's right-click menu on a layer: copy, paste, duplicate and
 * delete, the layer order, align, then auto layout on or off,
 * opening a text layer to visitors, the Shader Builder, and adding a picture
 * to the brand kit's images (BrandImageRow). A right-click on a layer outside the selection selects
 * that layer first, as in any drawing app.
 */

/** The id of the layer drawn on top at a point of the screen, if any. */
const layerAt = (x: number, y: number): string | null => {
  for (const el of document.elementsFromPoint(x, y)) {
    const id = el.closest("[data-layer-id]")?.getAttribute("data-layer-id");
    if (id) {
      return id;
    }
  }
  return null;
};

/** The everyday edits, in the order a drawing app lists them. */
const EDITS = ["copy", "cut", "paste", "duplicate", "delete"];
/** The layer order, top first. */
const ORDER = ["front", "forward", "backward", "back"];
/** Align, as one row of icons: one layer lines up with the artboard. */
const ALIGN: [string, ReactNode][] = [
  ["align-left", <AlignStartVertical key="l" size={14} />],
  ["align-center", <AlignCenterVertical key="c" size={14} />],
  ["align-right", <AlignEndVertical key="r" size={14} />],
  ["align-top", <AlignStartHorizontal key="t" size={14} />],
  ["align-middle", <AlignCenterHorizontal key="m" size={14} />],
  ["align-bottom", <AlignEndHorizontal key="b" size={14} />],
];

/** A command as a menu row: its name, and its keys at the right. */
function CommandRow({
  command,
  divided = false,
  run,
}: {
  command: Command | undefined;
  divided?: boolean;
  run: (fn: () => void) => () => void;
}) {
  if (!command) {
    return null;
  }
  const [keys] = command.keys ?? [];
  return (
    <button
      className={divided ? "panel-row panel-row--divided" : "panel-row"}
      disabled={command.enabled === false}
      onClick={run(command.run)}
      type="button"
    >
      <span>{command.label}</span>
      {keys ? <kbd className="layer-menu__keys">{formatKeys(keys)}</kbd> : null}
    </button>
  );
}

interface Open {
  at: { x: number; y: number };
  ids: string[];
}

function Menu({
  at,
  commands,
  editSvg,
  layers,
  onClose,
  onShader,
  onStack,
  onUnstack,
  onVisitorText,
}: {
  at: { x: number; y: number };
  /** The editor's commands; the menu runs them on the selection. */
  commands: Command[];
  /** Opens the one layer, when it is an SVG, in the SVG editor. */
  editSvg?: () => void;
  layers: BoardItem[];
  onClose: () => void;
  onShader: () => void;
  onStack: () => void;
  onUnstack: (id: string) => void;
  onVisitorText: (item: BoardItem) => void;
}) {
  const { ref, style } = useAnchoredPanel(at);
  const [only] = layers;
  const stack = layers.length === 1 && only && isStack(only) ? only : null;
  const text =
    layers.length === 1 &&
    only &&
    (only.kind === "text" || only.kind === "note")
      ? only
      : null;
  // One picture layer: it can go into the brand kit's images.
  const picture =
    layers.length === 1 && only
      ? (only.result?.url ?? only.imageUrl ?? null)
      : null;
  const run = (fn: () => void) => () => {
    fn();
    onClose();
  };
  const byId = (id: string) => commands.find((c) => c.id === id);
  return createPortal(
    <div data-surface="board">
      <button
        aria-label="Dismiss"
        className="panel-scrim layer-menu__scrim"
        onClick={onClose}
        onContextMenu={(e) => {
          e.preventDefault();
          onClose();
        }}
        tabIndex={-1}
        type="button"
      />
      <div
        className="panel-surface panel-popover layer-menu"
        ref={ref}
        style={style}
      >
        {EDITS.map((id) => (
          <CommandRow command={byId(id)} key={id} run={run} />
        ))}
        {ORDER.map((id, i) => (
          <CommandRow command={byId(id)} divided={i === 0} key={id} run={run} />
        ))}
        <div className="layer-menu__icons panel-row--divided">
          {ALIGN.map(([id, icon]) => {
            const command = byId(id);
            return command ? (
              <button
                aria-label={command.label}
                className="layer-menu__icon"
                disabled={command.enabled === false}
                key={id}
                onClick={run(command.run)}
                title={command.label}
                type="button"
              >
                {icon}
              </button>
            ) : null;
          })}
        </div>
        <button
          className="panel-row panel-row--divided"
          onClick={run(onStack)}
          type="button"
        >
          <HugeiconsIcon aria-hidden icon={LayoutTwoRowIcon} size={14} />
          <span>Add auto layout (⇧A)</span>
        </button>
        {stack ? (
          <button
            className="panel-row"
            onClick={run(() => onUnstack(stack.id))}
            type="button"
          >
            <HugeiconsIcon aria-hidden icon={LayoutTwoRowIcon} size={14} />
            <span>Remove auto layout</span>
          </button>
        ) : null}
        {text ? (
          <button
            aria-pressed={isVisitorText(text)}
            className="panel-row"
            onClick={run(() => onVisitorText(text))}
            type="button"
          >
            <PencilLine aria-hidden size={14} />
            <span>
              {isVisitorText(text)
                ? "Visitors and clients can edit · turn off"
                : "Let visitors and clients edit these words"}
            </span>
          </button>
        ) : null}
        {editSvg ? (
          <button className="panel-row" onClick={run(editSvg)} type="button">
            <Spline aria-hidden size={14} />
            <span>Edit SVG</span>
          </button>
        ) : null}
        <button className="panel-row" onClick={run(onShader)} type="button">
          <Sparkle aria-hidden size={14} />
          <span>Run through a shader (⇧H)</span>
        </button>
        <BrandImageRow rowClass="panel-row" url={picture} />
      </div>
    </div>,
    document.body
  );
}

export const useLayerMenu = ({
  commands,
  layers,
  onSelect,
  onShader,
  onStack,
  onUnstack,
  onVisitorText,
  selectedIds,
  svgEditorFor,
}: {
  /** The editor's commands (editorCommandList.ts). */
  commands: Command[];
  layers: BoardItem[];
  onSelect: (ids: string[]) => void;
  onShader: () => void;
  /** Stacks the selection; called after the right-clicked layer is selected. */
  onStack: (ids: string[]) => void;
  onUnstack: (id: string) => void;
  /** Opens a text layer's words to visitors with the edit password, or closes them. */
  onVisitorText: (item: BoardItem) => void;
  selectedIds: readonly string[];
  /** Opens an SVG layer in the SVG editor; undefined for any other layer. */
  svgEditorFor?: (item: BoardItem) => (() => void) | undefined;
}) => {
  const [open, setOpen] = useState<Open | null>(null);

  // Read through a ref by the listener below, which is added once.
  const latest = useRef({ onSelect, selectedIds });
  latest.current = { onSelect, selectedIds };

  const onContextMenu = (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    // Only on the artboard: a field or a panel keeps the browser's own menu.
    if (!target.closest?.(".creative__stage")) {
      return;
    }
    // The layer drawn on top at the pointer, even under the selection's box:
    // a right-click on words inside a picked auto layout is about the words.
    const hit =
      layerAt(e.clientX, e.clientY) ??
      target.closest("[data-layer-id]")?.getAttribute("data-layer-id") ??
      null;
    let ids = [...latest.current.selectedIds];
    if (hit !== null && !ids.includes(hit)) {
      ids = [hit];
      latest.current.onSelect(ids);
    }
    if (ids.length === 0) {
      return;
    }
    e.preventDefault();
    setOpen({ at: { x: e.clientX, y: e.clientY }, ids });
  };

  // On the document rather than the editor's element, which is a dialog and
  // takes no handlers of its own; the artboard check above scopes it.
  const handler = useRef(onContextMenu);
  handler.current = onContextMenu;
  useEffect(() => {
    const listen = (e: MouseEvent) => handler.current(e);
    document.addEventListener("contextmenu", listen);
    return () => document.removeEventListener("contextmenu", listen);
  }, []);

  const picked = open ? layers.filter((l) => open.ids.includes(l.id)) : [];
  const [onlyPicked] = picked;
  const menu = open ? (
    <Menu
      at={open.at}
      commands={commands}
      editSvg={
        picked.length === 1 && onlyPicked
          ? svgEditorFor?.(onlyPicked)
          : undefined
      }
      layers={picked}
      onClose={() => setOpen(null)}
      onShader={onShader}
      onStack={() => onStack(open.ids)}
      onUnstack={onUnstack}
      onVisitorText={onVisitorText}
    />
  ) : null;

  return { menu };
};
