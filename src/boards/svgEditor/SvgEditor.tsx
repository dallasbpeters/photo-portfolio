import paper from "paper";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { saveSvgEdit } from "../io/svgEditEvents";
import { type Paint, SvgEditorEngine } from "./engine";
import { SvgEditorPanel } from "./SvgEditorPanel";
import { createTools, type ToolName, togglePointAt } from "./tools";
import "./SvgEditor.css";

/**
 * An SVG edited where it sits on the board.
 *
 * Opens over the item at the item's size (SvgEditorHost measures it), with
 * the tools above it and the paint and actions beside it. Save writes the
 * file back onto the item through the same path the Colours panel uses
 * (io/svgEditEvents.ts), so a node keeps the edit as a new version.
 */

const TOOLS: { key: string; label: string; name: ToolName; title: string }[] = [
  { key: "v", label: "Select", name: "select", title: "Select and move (V)" },
  {
    key: "a",
    label: "Points",
    name: "direct",
    title: "Edit points and curves (A)",
  },
  { key: "p", label: "Pen", name: "pen", title: "Draw Bézier paths (P)" },
  { key: "r", label: "Rect", name: "rect", title: "Rectangle (R)" },
  { key: "e", label: "Ellipse", name: "ellipse", title: "Ellipse (E)" },
];

/** Smallest stage, so a small icon on the board can still be worked on. */
const MIN_STAGE = 320;
const ZOOM_STEP = 1.1;

const stageBox = (rect: DOMRect) => {
  const width = Math.max(rect.width, MIN_STAGE);
  const height = Math.max(rect.height, MIN_STAGE);
  return {
    height,
    left: Math.max(8, rect.left - (width - rect.width) / 2),
    top: Math.max(56, rect.top - (height - rect.height) / 2),
    width,
  };
};

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

/** Keys meant for a field or an open dialog, not for the editor. */
const ignoresKeys = (target: EventTarget | null) =>
  isTyping(target) ||
  (target instanceof Element && target.closest('[role="dialog"]') !== null);

/** The ⌘/Ctrl shortcut for a key, if it has one. */
const shortcutFor = (
  engine: SvgEditorEngine,
  key: string,
  shift: boolean,
  onSave: () => void
): (() => void) | undefined => {
  switch (key) {
    case "z":
      return shift ? () => engine.redo() : () => engine.undo();
    case "g":
      return shift ? () => engine.ungroup() : () => engine.group();
    case "a":
      return () => engine.selectAll();
    case "s":
      return onSave;
    default:
      return;
  }
};

export function SvgEditor({
  itemId,
  onClose,
  rect,
  url,
}: {
  itemId: string;
  onClose: () => void;
  rect: DOMRect;
  url: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SvgEditorEngine | null>(null);
  const toolsRef = useRef<Record<ToolName, paper.Tool> | null>(null);
  const [tool, setTool] = useState<ToolName>("select");
  const [paint, setPaint] = useState<Paint | null>(null);
  const [count, setCount] = useState(0);
  const [history, setHistory] = useState({ redo: false, undo: false });
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [saving, setSaving] = useState(false);
  // The paint a new shape is drawn with: the last one chosen.
  const styleRef = useRef({
    fill: "#041045" as string | null,
    stroke: null as string | null,
    strokeWidth: 1,
  });
  const box = stageBox(rect);

  // Load the file and start the engine on the stage's canvas.
  useEffect(() => {
    let alive = true;
    let engine: SvgEditorEngine | null = null;
    fetch(url, { mode: "cors" })
      .then((res) =>
        res.ok ? res.text() : Promise.reject(new Error("Couldn't read the SVG"))
      )
      .then((svg) => {
        const canvas = canvasRef.current;
        if (!(alive && canvas)) {
          return;
        }
        engine = new SvgEditorEngine(canvas, svg);
        engineRef.current = engine;
        toolsRef.current = createTools(engine, () => styleRef.current);
        toolsRef.current.select.activate();
        engine.subscribe(() => {
          const { current } = engineRef;
          if (!current) {
            return;
          }
          const next = current.paint;
          setPaint(next);
          if (next) {
            styleRef.current = {
              fill: next.fill,
              stroke: next.stroke,
              strokeWidth: next.strokeWidth || 1,
            };
          }
          setCount(current.selectedTop.length);
          setHistory({ redo: current.canRedo, undo: current.canUndo });
        });
        setState("ready");
      })
      .catch(() => alive && setState("failed"));
    return () => {
      alive = false;
      engine?.destroy();
      engineRef.current = null;
    };
  }, [url]);

  const chooseTool = (name: ToolName) => {
    const tools = toolsRef.current;
    if (!tools) {
      return;
    }
    (tools.pen as paper.Tool & { finish?: () => void }).finish?.();
    tools[name].activate();
    setTool(name);
  };

  const close = () => {
    const engine = engineRef.current;
    if (engine?.canUndo) {
      toast("Close without saving your changes to this SVG?", {
        action: { label: "Discard", onClick: onClose },
      });
      return;
    }
    onClose();
  };

  /** Delete: the selected points with the point tool, else the shapes. */
  const removeSelected = (active: SvgEditorEngine) => {
    if (tool === "direct") {
      deletePoints(active);
      return;
    }
    active.deleteSelection();
  };

  /** Enter or Escape ends a pen path; Escape then clears, then closes. */
  const finishOrDismiss = (active: SvgEditorEngine, key: string) => {
    if (tool === "pen") {
      (
        toolsRef.current?.pen as paper.Tool & { finish?: () => void }
      )?.finish?.();
      return;
    }
    if (key !== "escape") {
      return;
    }
    if (active.selection.length > 0) {
      active.clearSelection();
      active.notify();
      return;
    }
    close();
  };

  /** A key with no shortcut: delete, finish, or (without ⌘/Ctrl) pick a tool. */
  const onPlainKey = (
    active: SvgEditorEngine,
    key: string,
    event: KeyboardEvent,
    mod: boolean
  ) => {
    if (key === "delete" || key === "backspace") {
      event.preventDefault();
      removeSelected(active);
      return;
    }
    if (key === "enter" || key === "escape") {
      finishOrDismiss(active, key);
      return;
    }
    if (mod) {
      return;
    }
    const match = TOOLS.find((t) => t.key === key);
    if (match) {
      chooseTool(match.name);
    }
  };

  const save = async () => {
    const engine = engineRef.current;
    if (!engine) {
      return;
    }
    setSaving(true);
    try {
      await saveSvgEdit(itemId, engine.toSvg());
      toast.success("SVG saved");
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save it");
    } finally {
      setSaving(false);
    }
  };

  // The keys are the editor's while it is open: caught before the board
  // sees them, so Delete removes a shape here and not the item there.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine || ignoresKeys(event.target)) {
        return;
      }
      event.stopPropagation();
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      const shortcut = mod
        ? shortcutFor(engine, key, event.shiftKey, () => {
            void save();
          })
        : undefined;
      if (shortcut) {
        event.preventDefault();
        shortcut();
        return;
      }
      onPlainKey(engine, key, event, mod);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  // Wheel pans the drawing; with ⌘ or Ctrl (or a pinch) it zooms at the
  // pointer, so a small part can be worked on close up.
  const onWheel = (event: React.WheelEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine) {
      return;
    }
    const { view } = engine.scope;
    if (event.ctrlKey || event.metaKey) {
      const factor = event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
      const at = view.viewToProject(
        new paper.Point(event.nativeEvent.offsetX, event.nativeEvent.offsetY)
      );
      const before = view.zoom;
      view.zoom = Math.min(Math.max(before * factor, 0.05), 64);
      view.center = at.add(
        view.center.subtract(at).multiply(before / view.zoom)
      );
    } else {
      view.center = view.center.add(
        new paper.Point(event.deltaX, event.deltaY).divide(view.zoom)
      );
    }
  };

  const onDoubleClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (engine && tool === "direct") {
      togglePointAt(
        engine,
        engine.scope.view.viewToProject(
          new paper.Point(event.nativeEvent.offsetX, event.nativeEvent.offsetY)
        )
      );
    }
  };

  const engine = engineRef.current;
  return (
    <div className="svg-editor">
      <div className="svg-editor__scrim" />
      <div
        aria-label="SVG tools"
        className="svg-editor__bar"
        role="toolbar"
        style={{ left: box.left, top: box.top - 48 }}
      >
        {TOOLS.map((t) => (
          <Button
            aria-pressed={tool === t.name}
            key={t.name}
            onClick={() => chooseTool(t.name)}
            size="xs"
            title={t.title}
            variant={tool === t.name ? "selected" : "ghost"}
          >
            {t.label}
          </Button>
        ))}
        <span className="svg-editor__divider" />
        <Button
          disabled={!history.undo}
          onClick={() => engine?.undo()}
          size="xs"
          title="Undo (⌘Z)"
          variant="ghost"
        >
          Undo
        </Button>
        <Button
          disabled={!history.redo}
          onClick={() => engine?.redo()}
          size="xs"
          title="Redo (⇧⌘Z)"
          variant="ghost"
        >
          Redo
        </Button>
        <Button
          onClick={() => engine?.fit()}
          size="xs"
          title="Fit the drawing to the frame"
          variant="ghost"
        >
          Fit
        </Button>
      </div>

      <div
        className="svg-editor__stage"
        style={{
          height: box.height,
          left: box.left,
          top: box.top,
          width: box.width,
        }}
      >
        {state === "failed" ? (
          <p className="svg-editor__message">
            This SVG couldn't be read, so it can't be edited here.
          </p>
        ) : null}
        <canvas
          className="svg-editor__canvas"
          data-tool={tool}
          height={box.height}
          onDoubleClick={onDoubleClick}
          onWheel={onWheel}
          ref={canvasRef}
          width={box.width}
        />
      </div>

      <aside
        aria-label="SVG paint and actions"
        className="svg-editor__side"
        style={sidePlacement(box)}
      >
        {engine && state === "ready" ? (
          <SvgEditorPanel
            count={count}
            engine={engine}
            onFailed={(message) => toast.error(message)}
            paint={paint}
          />
        ) : null}
        <div className="svg-editor__actions">
          <Button onClick={close} size="sm" variant="ghost">
            Cancel
          </Button>
          <Button
            disabled={saving || state !== "ready"}
            onClick={() => void save()}
            size="sm"
          >
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </aside>
    </div>
  );
}

/** Beside the stage on the right, or the left when there's no room. */
const SIDE_WIDTH = 248;
const sidePlacement = (box: ReturnType<typeof stageBox>) => {
  const right = box.left + box.width + 12;
  const fits = right + SIDE_WIDTH < window.innerWidth - 8;
  return {
    left: fits ? right : Math.max(8, box.left - SIDE_WIDTH - 12),
    top: box.top,
  };
};

/** Removes the selected points of the selected paths (the point tool). */
const deletePoints = (engine: SvgEditorEngine) => {
  const segments = (engine.scope.project.selectedItems as paper.Item[])
    .flatMap((item) => (item instanceof paper.Path ? item.segments : []))
    .filter((segment) => segment.selected);
  if (segments.length === 0) {
    engine.deleteSelection();
    return;
  }
  engine.checkpoint();
  for (const segment of segments) {
    segment.remove();
  }
  engine.notify();
};
