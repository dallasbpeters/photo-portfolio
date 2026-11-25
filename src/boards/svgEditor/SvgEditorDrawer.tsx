import {
  GripVertical,
  PanelLeft,
  PanelRight,
  PictureInPicture2,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { useDraggablePanel } from "../hooks/useDraggablePanel";
import { type Dock, useStudioDock } from "../studio/useStudioDock";
import "../studio/Studio.css";

/**
 * The SVG editor's settings, in the Studio's drawer: paint, effects, clip
 * and the rest on one tab, the layers on another. It docks where the Studio
 * docks (left, right, or floating, dragged by its header) and its inner edge
 * drags to set its width, so the drawing it edits stays in view on the board.
 */

const DOCKS: { Icon: typeof PanelLeft; id: Dock; label: string }[] = [
  { Icon: PanelLeft, id: "left", label: "Dock on the left" },
  { Icon: PictureInPicture2, id: "float", label: "Float" },
  { Icon: PanelRight, id: "right", label: "Dock on the right" },
];

type Tab = "edit" | "layers";

export function SvgEditorDrawer({
  edit,
  layers,
  title,
}: {
  /** Paint, effects, combine, clip: SvgEditorPanel. */
  edit: ReactNode;
  layers: ReactNode;
  title: string;
}) {
  const dock = useStudioDock();
  const drag = useDraggablePanel("svg-editor-drawer:position", (at) =>
    dock.dropAt(at.x)
  );
  const [tab, setTab] = useState<Tab>("edit");
  const docked = dock.dock !== "float";
  return (
    <aside
      aria-label="SVG settings"
      className={[
        "studio",
        "svg-editor-drawer",
        drag.dragging ? "studio--dragging" : "",
        docked ? `studio--docked studio--docked-${dock.dock}` : "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-dock={dock.dock}
      style={docked ? dock.style : drag.style}
    >
      <header className="studio__head" {...(docked ? {} : drag.handleProps)}>
        <GripVertical aria-hidden className="studio__grip" size={14} />
        <strong>SVG</strong>
        <span className="studio__brand">{title}</span>
        {DOCKS.map(({ Icon, id, label }) => (
          <button
            aria-label={label}
            className="studio__icon"
            data-active={dock.dock === id ? "" : undefined}
            key={id}
            onClick={() => dock.set(id)}
            title={label}
            type="button"
          >
            <Icon size={15} />
          </button>
        ))}
      </header>
      <div className="svg-editor-drawer__tabs" role="tablist">
        {(
          [
            ["edit", "Paint & effects"],
            ["layers", "Layers"],
          ] as const
        ).map(([id, label]) => (
          <button
            aria-selected={tab === id}
            className="svg-editor-drawer__tab"
            key={id}
            onClick={() => setTab(id)}
            role="tab"
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
      <div className="svg-editor-drawer__body">
        {tab === "edit" ? edit : null}
        {tab === "layers" ? layers : null}
      </div>
      {docked ? (
        <span
          aria-hidden
          className="studio__edge"
          onPointerDown={dock.startResize}
          title="Drag to set the width"
        />
      ) : null}
    </aside>
  );
}
