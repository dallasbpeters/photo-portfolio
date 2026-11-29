import paper from "paper";
import { type RefObject, useEffect, useRef, useState } from "react";
import { duplicateSelection } from "./duplicate";
import type { SvgEditorEngine } from "./engine";
import {
  deletePoints,
  hasPaths,
  makeCompound,
  outlineStroke,
  releaseCompound,
  reversePaths,
  setPointsSmooth,
  simplifyPaths,
} from "./pathActions";
import { canJoin, joinPoints, splitAtPoints } from "./splitJoin";
import { selectedSegments } from "./tools";
import { flipSelection } from "./transform";

/**
 * The editor's right-click menu: what can be done to what was clicked, at
 * the pointer. With the Points tool, the points first (split, join, smooth,
 * corner); then the paths (reverse, simplify, outline stroke, compound);
 * then the shapes (duplicate, order, group, flip, delete). Only what
 * applies is offered.
 */

interface Item {
  hint?: string;
  label: string;
  run: () => unknown;
}

const groupsFor = (engine: SvgEditorEngine, tool: string): Item[][] => {
  const points =
    tool === "direct" ? selectedSegments(engine.scope.project).length : 0;
  const top = engine.selectedTop;
  const groups: Item[][] = [];
  if (points > 0) {
    groups.push([
      { hint: "C", label: "Split path here", run: () => splitAtPoints(engine) },
      ...(canJoin(engine)
        ? [{ hint: "⌘J", label: "Join ends", run: () => joinPoints(engine) }]
        : []),
      { label: "Make smooth", run: () => setPointsSmooth(engine, true) },
      { label: "Make corner", run: () => setPointsSmooth(engine, false) },
      { hint: "⌫", label: "Delete points", run: () => deletePoints(engine) },
    ]);
  }
  if (hasPaths(engine)) {
    const paths = top.filter((i) => i instanceof paper.Path);
    groups.push([
      { label: "Reverse path direction", run: () => reversePaths(engine) },
      { label: "Simplify path", run: () => simplifyPaths(engine) },
      ...(paths.some((p) => p.strokeColor && p.strokeWidth > 0)
        ? [{ label: "Outline stroke", run: () => outlineStroke(engine) }]
        : []),
      ...(paths.length >= 2
        ? [{ label: "Make compound path", run: () => makeCompound(engine) }]
        : []),
      ...(top.some((i) => i instanceof paper.CompoundPath)
        ? [
            {
              label: "Release compound path",
              run: () => releaseCompound(engine),
            },
          ]
        : []),
    ]);
  }
  if (top.length > 0) {
    groups.push([
      {
        hint: "⌘D",
        label: "Duplicate",
        run: () => duplicateSelection(engine),
      },
      { label: "Bring forward", run: () => engine.forward() },
      { label: "Send backward", run: () => engine.backward() },
      top.length >= 2
        ? { hint: "⌘G", label: "Group", run: () => engine.group() }
        : { label: "Ungroup", run: () => engine.ungroup() },
      {
        label: "Flip side to side",
        run: () => flipSelection(engine, "horizontal"),
      },
      {
        label: "Flip top to bottom",
        run: () => flipSelection(engine, "vertical"),
      },
      { hint: "⌫", label: "Delete", run: () => engine.deleteSelection() },
    ]);
  }
  return groups;
};

/** Picks what was right-clicked, unless it is already in the selection. */
const pickAt = (engine: SvgEditorEngine, at: paper.Point, tool: string) => {
  const { scope } = engine;
  const hit = scope.project.hitTest(at, {
    fill: true,
    segments: tool === "direct",
    stroke: true,
    tolerance: 4 / scope.view.zoom,
  });
  if (!hit) {
    return;
  }
  if (tool === "direct" && hit.type === "segment") {
    if (!hit.segment.selected) {
      for (const segment of selectedSegments(scope.project)) {
        segment.selected = false;
      }
      hit.segment.selected = true;
      hit.segment.path.selected = true;
    }
    engine.notify();
    return;
  }
  const item = engine.pickable(hit.item, tool === "direct");
  if (item && !item.selected) {
    engine.select(item);
  }
  engine.notify();
};

export function SvgEditorContextMenu({
  canvas,
  engine,
  tool,
}: {
  canvas: RefObject<HTMLCanvasElement | null>;
  engine: SvgEditorEngine;
  tool: string;
}) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const menu = useRef<HTMLDivElement>(null);
  const toolRef = useRef(tool);
  toolRef.current = tool;

  useEffect(() => {
    const el = canvas.current;
    if (!el) {
      return;
    }
    const open = (event: MouseEvent) => {
      event.preventDefault();
      const box = el.getBoundingClientRect();
      pickAt(
        engine,
        engine.scope.view.viewToProject(
          new paper.Point(event.clientX - box.left, event.clientY - box.top)
        ),
        toolRef.current
      );
      setAt({ x: event.clientX, y: event.clientY });
    };
    el.addEventListener("contextmenu", open);
    return () => el.removeEventListener("contextmenu", open);
  }, [canvas, engine]);

  // Closes on a press anywhere else; the first item takes the keys.
  useEffect(() => {
    if (!at) {
      return;
    }
    menu.current?.querySelector("button")?.focus();
    const close = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) {
        setAt(null);
      }
    };
    window.addEventListener("pointerdown", close, true);
    return () => window.removeEventListener("pointerdown", close, true);
  }, [at]);

  if (!at) {
    return null;
  }
  const groups = groupsFor(engine, tool);
  if (groups.length === 0) {
    return null;
  }
  const rows = groups.reduce((n, g) => n + g.length, 0);
  return (
    <div
      aria-label="Actions"
      className="svg-editor-menu"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          setAt(null);
        }
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          const buttons = [...(menu.current?.querySelectorAll("button") ?? [])];
          const now = buttons.indexOf(
            document.activeElement as HTMLButtonElement
          );
          const step = event.key === "ArrowDown" ? 1 : -1;
          buttons[(now + step + buttons.length) % buttons.length]?.focus();
        }
      }}
      ref={menu}
      role="menu"
      style={{
        left: Math.min(at.x, window.innerWidth - 220),
        top: Math.min(at.y, window.innerHeight - rows * 30 - 24),
      }}
    >
      {groups.map((group) => (
        <div className="svg-editor-menu__group" key={group[0]?.label}>
          {group.map((item) => (
            <button
              className="svg-editor-menu__item"
              key={item.label}
              onClick={() => {
                item.run();
                setAt(null);
              }}
              role="menuitem"
              type="button"
            >
              {item.label}
              {item.hint ? (
                <span className="svg-editor-menu__hint">{item.hint}</span>
              ) : null}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
