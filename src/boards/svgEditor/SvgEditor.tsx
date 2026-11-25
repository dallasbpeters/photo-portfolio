import { GripVertical, RotateCw } from "lucide-react";
import paper from "paper";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useDraggablePanel } from "../hooks/useDraggablePanel";
import { saveSvgEdit } from "../io/svgEditEvents";
import { type Paint, SvgEditorEngine } from "./engine";
import { togglePointAt } from "./pathPoints";
import { SvgEditorDrawer } from "./SvgEditorDrawer";
import { SvgEditorLayers } from "./SvgEditorLayers";
import { SvgEditorPanel } from "./SvgEditorPanel";
import { SvgEditorPointTools } from "./SvgEditorPointTools";
import { joinPoints, splitAtPoints } from "./splitJoin";
import { embedTextFonts } from "./svgFonts";
import { packImages } from "./svgImages";
import { createTools, selectedSegments, textAt } from "./tools";
import "./SvgEditor.css";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AlignSelectionIcon,
  EaseCurveControlPointsIcon,
  OvalIcon,
  PenTool01Icon,
  SquareIcon,
  TextFontIcon,
} from "@hugeicons-pro/core-stroke-sharp";
import FitToScreenIcon from "@hugeicons-pro/core-stroke-sharp/FitToScreenIcon";
import Redo02Icon from "@hugeicons-pro/core-stroke-sharp/Redo02Icon";
import Undo02Icon from "@hugeicons-pro/core-stroke-sharp/Undo02Icon";

type ToolName = "select" | "direct" | "pen" | "rect" | "ellipse" | "text";

interface ToolItem {
  icon: typeof AlignSelectionIcon; // <-- Uses the exact IconSvgObject type from your Pro icons
  key: string;
  label: string;
  name: ToolName;
  title: string;
}

const TOOLS: ToolItem[] = [
  {
    icon: AlignSelectionIcon,
    key: "v",
    label: "Select",
    name: "select",
    title: "Select and move (V)",
  },
  {
    icon: EaseCurveControlPointsIcon,
    key: "a",
    label: "Points",
    name: "direct",
    title: "Edit points and curves (A)",
  },
  {
    icon: PenTool01Icon,
    key: "p",
    label: "Pen",
    name: "pen",
    title: "Draw Bézier paths (P)",
  },
  {
    icon: SquareIcon,
    key: "r",
    label: "Rect",
    name: "rect",
    title: "Rectangle (R)",
  },
  {
    icon: OvalIcon,
    key: "e",
    label: "Ellipse",
    name: "ellipse",
    title: "Ellipse (E)",
  },
  {
    icon: TextFontIcon,
    key: "t",
    label: "Text",
    name: "text",
    title: "Text: click to type (T)",
  },
];

const ZOOM_STEP = 1.1;
const TOOLS_DOWN = "svg-editor-tools:down";
/** Smaller than this on the board, the drawing opens fitted to the window. */
const MIN_IN_PLACE = 160;

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

/** Keys left alone: a field's, a dialog's, and the modifiers paper.js reads. */
const MODIFIER_KEYS = new Set(["Alt", "Control", "Meta", "Shift"]);
const ignoresKeys = (event: KeyboardEvent, target = event.target) =>
  MODIFIER_KEYS.has(event.key) ||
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
    case "j":
      // Join the two selected end points, as Illustrator's ⌘J.
      return () => {
        joinPoints(engine);
      };
    default:
      return;
  }
};

export function SvgEditor({
  defaultTitle,
  itemId,
  onClose,
  rect,
  url,
}: {
  /** The name a file with no title starts with: its frame's title. */
  defaultTitle?: string | null;
  itemId: string;
  onClose: () => void;
  /** Where the item is on screen: the drawing opens over it, in place. */
  rect?: DOMRect;
  url: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SvgEditorEngine | null>(null);
  const toolsRef = useRef<Record<ToolName, paper.Tool> | null>(null);
  const [tool, setTool] = useState<ToolName>("select");
  const [paint, setPaint] = useState<Paint | null>(null);
  const [count, setCount] = useState(0);
  /** Points picked with the Points tool, for Split and Join. */
  const [points, setPoints] = useState(0);
  const [history, setHistory] = useState({ redo: false, undo: false });
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [saving, setSaving] = useState(false);
  // The paint a new shape is drawn with: the last one chosen.
  const styleRef = useRef({
    fill: "#041045" as string | null,
    stroke: null as string | null,
    strokeWidth: 1,
  });
  const stageRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const drag = useDraggablePanel("svg-editor-tools:position");
  // The tool bar runs across or down the screen, as it was left.
  const [across, setAcross] = useState(
    () => localStorage.getItem(TOOLS_DOWN) === null
  );
  useEffect(() => {
    if (across) {
      localStorage.removeItem(TOOLS_DOWN);
    } else {
      localStorage.setItem(TOOLS_DOWN, "1");
    }
  }, [across]);
  // Kept on screen when the window shrinks. Read through a ref, so the
  // listener isn't added again on every render.
  const fitToolbar = useRef(drag.fit);
  fitToolbar.current = drag.fit;
  useEffect(() => {
    const onResize = () => fitToolbar.current(toolbarRef.current);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const [artboard, setArtboard] = useState<{
    height: number;
    left: number;
    top: number;
    width: number;
  } | null>(null);
  const [zoom, setZoom] = useState(1);
  // Bumped on every change the layers list shows (selection, order, groups).
  const [, setRevision] = useState(0);
  // The text being typed into, and what it said before, to put back on Escape.
  const [editing, setEditing] = useState<{
    before: string;
    isNew: boolean;
    text: paper.PointText;
  } | null>(null);
  const startEditing = useCallback((text: paper.PointText, isNew: boolean) => {
    if (!isNew) {
      engineRef.current?.checkpoint();
    }
    setEditing({ before: text.content, isNew, text });
  }, []);

  // Read once, when the file loads; a frame renamed later doesn't rename it.
  const defaultTitleRef = useRef(defaultTitle);
  // Read once, when the file loads: where the item was on the board.
  const rectRef = useRef(rect);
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
        if (!engine.title && defaultTitleRef.current) {
          engine.setTitle(defaultTitleRef.current);
        }
        engineRef.current = engine;
        const created = engine;
        // The artboard is drawn as a box behind the canvas, kept on the
        // file's frame as the view zooms and scrolls.
        created.onView(() => {
          const { view } = created.scope;
          const a = view.projectToView(created.frame.topLeft);
          const b = view.projectToView(created.frame.bottomRight);
          setArtboard({
            height: b.y - a.y,
            left: a.x,
            top: a.y,
            width: b.x - a.x,
          });
          setZoom(view.zoom);
        });
        const stage = stageRef.current;
        if (stage) {
          created.resize(stage.clientWidth, stage.clientHeight);
          // In place: the drawing opens exactly over the item on the board,
          // unless the board is zoomed out too far to work on it there.
          const box = stage.getBoundingClientRect();
          const at = rectRef.current;
          if (at && Math.min(at.width, at.height) >= MIN_IN_PLACE) {
            created.placeOver({
              height: at.height,
              width: at.width,
              x: at.left - box.left,
              y: at.top - box.top,
            });
          } else {
            created.fit();
          }
        }
        toolsRef.current = createTools(
          engine,
          () => styleRef.current,
          startEditing
        );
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
          setPoints(selectedSegments(current.scope.project).length);
          setRevision((n) => n + 1);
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
  }, [url, startEditing]);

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
    if (active.path.length > 0) {
      active.exitTo();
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
    // C cuts the path at the selected points, as Illustrator's scissors.
    if (key === "c" && tool === "direct") {
      splitAtPoints(active);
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
      // The text's faces packed in, so the board's picture of it draws them.
      // Fonts and linked images packed in, so the board's picture of the
      // file draws them; the links are kept for reopening.
      await saveSvgEdit(
        itemId,
        await embedTextFonts(await packImages(engine.toSvg()))
      );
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
      if (!engine || ignoresKeys(event)) {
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
      engine.zoomAt(
        view.zoom * factor,
        view.viewToProject(
          new paper.Point(event.nativeEvent.offsetX, event.nativeEvent.offsetY)
        )
      );
    } else {
      engine.panBy(new paper.Point(event.deltaX, event.deltaY));
    }
  };

  // Double-click: with Points, a point turns smooth or corner; with Select,
  // a group is entered so its own shapes can be picked.
  const onDoubleClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine) {
      return;
    }
    const at = engine.scope.view.viewToProject(
      new paper.Point(event.nativeEvent.offsetX, event.nativeEvent.offsetY)
    );
    if (tool === "direct") {
      togglePointAt(engine, at);
      return;
    }
    const text = textAt(engine, at);
    if (text && (tool === "select" || tool === "text")) {
      engine.select(text);
      startEditing(text, false);
      return;
    }
    if (tool === "select") {
      const hit = engine.scope.project.hitTest(at, {
        fill: true,
        stroke: true,
        tolerance: 4 / engine.scope.view.zoom,
      });
      const item = hit ? engine.pickable(hit.item) : null;
      if (item) {
        engine.enter(item);
      }
    }
  };

  // The canvas fills the stage, and follows it when the window resizes.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    const observer = new ResizeObserver(() => {
      engineRef.current?.resize(stage.clientWidth, stage.clientHeight);
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const engine = engineRef.current;
  const ready = engine && state === "ready";
  return (
    <div className="svg-editor">
      <div
        aria-label="Tools"
        className={[
          "board-panel board-panel--bottom-left board-header svg-editor__toolbar",
          across ? "" : "svg-editor__toolbar--down",
          drag.dragging ? "board-header--dragging" : "",
        ].join(" ")}
        ref={toolbarRef}
        role="toolbar"
        style={drag.style}
      >
        {/* Moved by its grip, as the board's own bar is: anywhere on
              screen, remembered, double-click to put it back. */}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: a pointer drag handle; the bar works where it is */}
        {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: as above */}
        <span
          className="board-header__grip"
          onDoubleClick={drag.reset}
          title="Drag to move · double-click to reset"
          {...drag.handleProps}
        >
          <GripVertical aria-hidden size={16} />
        </span>
        {TOOLS.map((t) => (
          <Button
            aria-label={t.label}
            aria-pressed={tool === t.name}
            key={t.name}
            onClick={() => chooseTool(t.name)}
            size="xs"
            title={t.title}
            variant={tool === t.name ? "selected" : "ghost"}
          >
            <HugeiconsIcon icon={t.icon} size={14} />
          </Button>
        ))}
        <span className="svg-editor__divider" />
        <Button
          aria-label="Undo"
          disabled={!history.undo}
          onClick={() => engine?.undo()}
          size="xs"
          title="Undo (⌘Z)"
          variant="ghost"
        >
          <HugeiconsIcon icon={Undo02Icon} size={14} />
        </Button>
        <Button
          aria-label="Redo"
          disabled={!history.redo}
          onClick={() => engine?.redo()}
          size="xs"
          title="Redo (⇧⌘Z)"
          variant="ghost"
        >
          <HugeiconsIcon icon={Redo02Icon} size={14} />
        </Button>
        <span className="svg-editor__divider" />
        <Button
          aria-label="Fit"
          onClick={() => engine?.fit()}
          size="xs"
          title="Fit the drawing to the window"
          variant="ghost"
        >
          <HugeiconsIcon icon={FitToScreenIcon} size={14} />
        </Button>
        <span className="svg-editor__zoom">{Math.round(zoom * 100)}%</span>
        <span className="svg-editor__divider" />
        <SvgEditorPointTools engine={engine} points={points} tool={tool} />
        <Button
          aria-label={across ? "Run the tools down" : "Run the tools across"}
          onClick={() => setAcross((was) => !was)}
          size="xs"
          title={
            across
              ? "Run the tools down the screen"
              : "Run the tools across the screen"
          }
          variant="ghost"
        >
          <RotateCw aria-hidden size={14} />
        </Button>
        <span className="svg-editor__divider" />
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
      </div>

      <div className="svg-editor__stage" ref={stageRef}>
        {artboard ? (
          <div
            aria-hidden="true"
            className="svg-editor__artboard"
            style={artboard}
          />
        ) : null}
        {state === "failed" ? (
          <p className="svg-editor__message">
            This SVG couldn't be read, so it can't be edited here.
          </p>
        ) : null}
        <canvas
          className="svg-editor__canvas"
          data-tool={tool}
          onDoubleClick={onDoubleClick}
          onWheel={onWheel}
          ref={canvasRef}
        />
        {editing && engine ? (
          <TextField
            editing={editing}
            engine={engine}
            onDone={() => {
              setEditing(null);
              // Done typing: back to Select, so the next drag moves things.
              chooseTool("select");
            }}
          />
        ) : null}
      </div>

      {ready ? (
        <SvgEditorDrawer
          edit={
            <SvgEditorPanel
              count={count}
              engine={engine}
              onFailed={(message) => toast.error(message)}
              paint={paint}
            />
          }
          layers={<SvgEditorLayers engine={engine} />}
          title={engine.title || defaultTitle || "Drawing"}
        />
      ) : null}
    </div>
  );
}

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

/**
 * The field text is typed into, just under the text on the canvas. What is
 * typed shows on the canvas as it is typed. Enter keeps it (Shift+Enter is
 * a new line), Escape puts it back; empty new text is removed.
 */
function TextField({
  editing,
  engine,
  onDone,
}: {
  editing: { before: string; isNew: boolean; text: paper.PointText };
  engine: SvgEditorEngine;
  onDone: () => void;
}) {
  const { before, text } = editing;
  const [value, setValue] = useState(text.content);
  // Blur follows Enter and Escape as the field goes; finish only once.
  const done = useRef<{ finished: boolean }>({ finished: false });
  const at = engine.scope.view.projectToView(text.bounds.bottomLeft);
  const finish = (keep: boolean) => {
    if (done.current.finished) {
      return;
    }
    done.current.finished = true;
    if (!keep) {
      text.content = before;
    }
    if (text.content.trim() === "") {
      text.remove();
    }
    engine.notify();
    onDone();
  };
  return (
    <textarea
      aria-label="Text"
      autoFocus
      className="svg-editor__text-field"
      onBlur={() => finish(true)}
      onChange={(event) => {
        setValue(event.target.value);
        text.content = event.target.value;
        engine.notify();
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.shiftKey) {
          event.preventDefault();
          finish(true);
        } else if (event.key === "Escape") {
          event.preventDefault();
          finish(false);
        }
      }}
      placeholder="Type here"
      rows={Math.max(1, value.split("\n").length)}
      style={{ left: Math.max(4, at.x), top: at.y + 6 }}
      value={value}
    />
  );
}
