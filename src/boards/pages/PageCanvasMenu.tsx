import {
  ArrowDownToLine,
  ArrowUpToLine,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  ClipboardPaste,
  Component,
  Copy,
  EyeOff,
  Group,
  PencilRuler,
  Trash2,
  Ungroup,
  Unlink,
} from "lucide-react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { isHiddenAt } from "../../../config/pageBreakpointEdit.js";
import { useAnchoredPanel } from "../hooks/useAnchoredPanel";
import { selectedComponent } from "./PageVariantFields";
import { useSiteComponentActions } from "./siteComponents";
import type { usePageCanvas } from "./usePageCanvas";
import "../creative/LayerMenu.css";

type Editor = ReturnType<typeof usePageCanvas>;
type Restack = "front" | "forward" | "backward" | "back";

/** The root layer `id` moved in paint order; later layers draw on top. */
export const restacked = <T extends { id: string }>(
  list: T[],
  id: string,
  to: Restack
): T[] => {
  const from = list.findIndex((entry) => entry.id === id);
  const item = list[from];
  if (!item) {
    return list;
  }
  const last = list.length - 1;
  const target = {
    back: 0,
    backward: Math.max(0, from - 1),
    forward: Math.min(last, from + 1),
    front: last,
  }[to];
  if (target === from) {
    return list;
  }
  const next = list.filter((_, i) => i !== from);
  next.splice(target, 0, item);
  return next;
};

function Row({
  children,
  icon,
  onClick,
}: {
  children: ReactNode;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      className="panel-row"
      onClick={onClick}
      role="menuitem"
      type="button"
    >
      {icon}
      <span>{children}</span>
    </button>
  );
}

/** Make a component from the selection, or open or detach an instance. */
function SiteComponentRows({
  editor,
  run,
}: {
  editor: Editor;
  run: (fn: () => void) => () => void;
}) {
  const actions = useSiteComponentActions(editor);
  if (!actions) {
    return null;
  }
  const found = actions.around(editor.selected);
  if (found) {
    return (
      <>
        <Row
          icon={<Component aria-hidden size={14} />}
          onClick={run(() => actions.open(found.component.id))}
        >
          Edit main component
        </Row>
        <Row
          icon={<Unlink aria-hidden size={14} />}
          onClick={run(() => actions.detach(found.instance.id))}
        >
          Detach instance
        </Row>
      </>
    );
  }
  return actions.canMake ? (
    <Row
      icon={<Component aria-hidden size={14} />}
      onClick={run(() =>
        actions.makeComponent(`Component ${actions.components.length + 1}`)
      )}
    >
      Create component
    </Row>
  ) : null;
}

/**
 * The page builder's right-click menu, as Framer has one: copy, group,
 * paint order, hide at this width and delete, for whatever is selected.
 */
export function PageCanvasMenu({
  at,
  editor,
  onClose,
  onEditComponent,
}: {
  at: { x: number; y: number };
  editor: Editor;
  onClose: () => void;
  onEditComponent: (id: string) => void;
}) {
  const { ref, style } = useAnchoredPanel(at);
  const { element, elements, selection, atBreakpoint, page } = editor;
  const run = (fn: () => void) => () => {
    fn();
    onClose();
  };
  const single = selection.length <= 1 && element;
  const root = single && elements.some((el) => el.id === element.id);
  const restack = (to: Restack) =>
    run(
      () => element && editor.reorderLayers(restacked(elements, element.id, to))
    );
  const several = selection.length > 1;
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
        aria-label="Layer actions"
        className="panel-surface panel-popover layer-menu"
        ref={ref}
        role="menu"
        style={style}
      >
        {single && (element.group?.stateful || element.canvasComponent) ? (
          <Row
            icon={<PencilRuler aria-hidden size={14} />}
            onClick={run(() => onEditComponent(element.id))}
          >
            {selectedComponent(editor)
              ? "Edit component"
              : "Edit main component"}
          </Row>
        ) : null}
        <SiteComponentRows editor={editor} run={run} />
        <Row
          icon={<Copy aria-hidden size={14} />}
          onClick={run(editor.duplicateSelected)}
        >
          Duplicate (⌘D)
        </Row>
        <Row
          icon={<ClipboardCopy aria-hidden size={14} />}
          onClick={run(editor.copySelected)}
        >
          Copy (⌘C)
        </Row>
        <Row
          icon={<ClipboardPaste aria-hidden size={14} />}
          onClick={run(editor.paste)}
        >
          Paste (⌘V)
        </Row>
        {single && editor.canGroup ? (
          <Row
            icon={<Group aria-hidden size={14} />}
            onClick={run(editor.groupSelected)}
          >
            Group (⌘G)
          </Row>
        ) : null}
        {single && element.kind === "group" ? (
          <Row
            icon={<Ungroup aria-hidden size={14} />}
            onClick={run(editor.ungroupSelected)}
          >
            Ungroup (⇧⌘G)
          </Row>
        ) : null}
        {root ? (
          <>
            <Row
              icon={<ArrowUpToLine aria-hidden size={14} />}
              onClick={restack("front")}
            >
              Bring to front (⌥⌘])
            </Row>
            <Row
              icon={<ChevronUp aria-hidden size={14} />}
              onClick={restack("forward")}
            >
              Bring forward (⌘])
            </Row>
            <Row
              icon={<ChevronDown aria-hidden size={14} />}
              onClick={restack("backward")}
            >
              Send backward (⌘[)
            </Row>
            <Row
              icon={<ArrowDownToLine aria-hidden size={14} />}
              onClick={restack("back")}
            >
              Send to back (⌥⌘[)
            </Row>
          </>
        ) : null}
        {atBreakpoint &&
        root &&
        !isHiddenAt(page, atBreakpoint.at, element.id) ? (
          <Row
            icon={<EyeOff aria-hidden size={14} />}
            onClick={run(() => atBreakpoint.hide(element.id, true))}
          >
            Hide on {atBreakpoint.at}
          </Row>
        ) : null}
        <Row
          icon={<Trash2 aria-hidden size={14} />}
          onClick={run(editor.removeSelected)}
        >
          {several ? `Delete ${selection.length} layers` : "Delete"}
        </Row>
      </div>
    </div>,
    document.body
  );
}
