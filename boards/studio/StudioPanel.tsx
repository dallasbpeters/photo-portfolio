import {
  ChevronDown,
  GripVertical,
  PanelLeft,
  PanelRight,
  PictureInPicture2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { TypeScale } from "../../config/typeScale";
import { useActiveBrand } from "../brand/ActiveBrand";
import { useDraggablePanel } from "../hooks/useDraggablePanel";
import type { ShaderConfig } from "../shaders/shaderConfig";
import { PaletteTool } from "./color/PaletteTool";
import { RampTool } from "./color/RampTool";
import { SchemeTool } from "./color/SchemeTool";
import type { StudioComposition } from "./composition";
import { CoverStudioTool } from "./covers/CoverStudioTool";
import { COVER_TOOL_ID } from "./covers/coverSettings";
import { FILTER_TOOL_ID, FilterStudioTool } from "./filter/FilterStudioTool";
import { ImageToolView, type StudioEditing } from "./ImageToolView";
import { MockupTool } from "./mockup/MockupTool";
import { MOCKUP_TOOL_ID } from "./mockup/settings";
import { lastValues, rememberValues } from "./presets";
import { StudioBrandPick } from "./StudioBrandPick";
import { SHADER_TOOL_ID, ShaderTool } from "./shader/ShaderTool";
import { SVG3D_TOOL_ID, Svg3dTool } from "./svg3d/Svg3dTool";
import {
  DEFAULT_PALETTE,
  defaultsOf,
  IMAGE_TOOLS,
  STUDIO_TOOLS,
} from "./tools";
import { TypeScaleTool } from "./type/TypeScaleTool";
import type { StudioParam, StudioRecipe, StudioValues } from "./types";
import { type Dock, useStudioDock } from "./useStudioDock";
import { useStudioSize } from "./useStudioSize";
import { useStudioTemplates } from "./useStudioTemplates";
import "./Studio.css";

/**
 * The Studio: generators for backgrounds, patterns, shapes and gradients, and
 * color tools for palettes and ramps, all in the active brand's colors.
 * Images are previewed live and land on the board as a PNG at the size
 * chosen; palettes can be saved back to the brand kit.
 */

/**
 * The tools that work on one picture (a 3D stage, a filter), all taking
 * the same props.
 */
const STAGE_TOOLS: Record<string, typeof Svg3dTool | undefined> = {
  [COVER_TOOL_ID]: CoverStudioTool,
  [FILTER_TOOL_ID]: FilterStudioTool,
  [MOCKUP_TOOL_ID]: MockupTool,
  [SVG3D_TOOL_ID]: Svg3dTool,
};

const GROUPS = [
  "Covers",
  "Images",
  "Layouts",
  "Shaders",
  "3D",
  "Color",
  "Type",
] as const;

const DOCKS: { Icon: typeof PanelLeft; id: Dock; label: string }[] = [
  { Icon: PanelLeft, id: "left", label: "Dock on the left" },
  { Icon: PictureInPicture2, id: "float", label: "Float" },
  { Icon: PanelRight, id: "right", label: "Dock on the right" },
];

/**
 * The frame the Studio is working for, when it's opened from the frame
 * editor: its size comes first among the sizes, "Add to board" becomes "Add
 * to frame", a picture can be set as the frame's background, and the type
 * scale can be applied to the frame's text.
 */
export interface StudioFrame {
  name: string;
  onApplyType: (scale: TypeScale) => void;
  onBackground: (file: File, recipe: StudioRecipe) => Promise<void> | void;
  /** Over the whole frame, on top: for a picture made from the selection in place. */
  onOver?: (file: File, recipe: StudioRecipe) => Promise<void> | void;
  /** How many layers are selected in the frame (0: the whole design). */
  selectionCount?: number;
  size: { h: number; w: number } | null;
  /** The frame's selection (or whole design) drawn as a picture. */
  snapshot?: () => Promise<Blob>;
  /** The selection where it sits in the frame, the rest left clear. */
  snapshotInPlace?: () => Promise<Blob>;
}

/**
 * A tool's settings as it was last left in this browser, on top of its
 * defaults (so a setting added since still has a value): the Studio opens
 * where it was, frame after frame.
 */
const lastOf = (tool: string, params: StudioParam[]) => {
  const last = lastValues(tool);
  return last ? { ...defaultsOf(params), ...last } : undefined;
};

/**
 * What a tool is working on: a shape's fill whichever tool fills it (with
 * the recipe only for the tool that made it), a placed picture only in the
 * tool that made it.
 */
const editingFor = (
  editing: StudioEditing | undefined,
  tool: string
): StudioEditing | undefined => {
  if (editing?.fill) {
    return editing.recipe?.tool === tool
      ? editing
      : { ...editing, recipe: null };
  }
  return editing?.recipe?.tool === tool ? editing : undefined;
};

export function StudioPanel({
  editing,
  frame,
  initialTool,
  onAdd,
  onAddComposition,
  onAddMany,
  onAddShader,
  selectedImage,
  onClose,
}: {
  /** A placed Studio picture opened to be changed, or a shape to fill. */
  editing?: StudioEditing;
  frame?: StudioFrame;
  initialTool: string;
  /**
   * Places the file on the board (or in the frame), with how it was made when
   * an image tool made it.
   */
  onAddMany?: (files: File[]) => void;
  /** Inserts editable layers from a type or layout tool. */
  onAddComposition?: (composition: StudioComposition) => void;
  /**
   * On the board: places a shader stack as a live shader, wired to the board
   * picture at `input` when it is one (the Shader Builder).
   */
  onAddShader?: (stack: ShaderConfig, input: string | null) => void;
  /** The selected canvas image, for Studio tools that take a picture as input. */
  selectedImage?: string | null;
  onAdd: (file: File, recipe?: StudioRecipe) => Promise<void> | void;
  onClose: () => void;
}) {
  const brand = useActiveBrand();
  // The brand's own templates in My Templates (layouts/templates.ts).
  useStudioTemplates(brand?.kit?.id);
  const entries = brand?.kit?.resolvedDoc.palette ?? [];
  const palette =
    entries.length > 0 ? entries.map((p) => p.value) : DEFAULT_PALETTE;
  const dock = useStudioDock();
  const drag = useDraggablePanel("board-studio:position", (at) =>
    dock.dropAt(at.x)
  );
  const docked = dock.dock !== "float";
  const size = useStudioSize(drag.pin);
  const [toolId, setToolId] = useState(initialTool);
  // In the frame editor the design's own panel takes the right side, so the
  // tool list folds away to give the tool the room: the header's button opens
  // it, and picking a tool folds it again. On the board there is the room, and
  // the list stays open down the left.
  const foldable = Boolean(frame);
  const [listOpen, setListOpen] = useState(!foldable);
  const [byTool, setByTool] = useState<Record<string, StudioValues>>(() =>
    editing?.recipe ? { [editing.recipe.tool]: editing.recipe.values } : {}
  );
  useEffect(() => setToolId(initialTool), [initialTool]);

  const imageTool = IMAGE_TOOLS.find((t) => t.id === toolId);
  const current = STUDIO_TOOLS.find((t) => t.id === toolId) ?? STUDIO_TOOLS[0];

  const view = () => {
    if (toolId === "palette") {
      return (
        <PaletteTool
          onAdd={onAdd}
          onAddComposition={onAddComposition}
          onAddMany={onAddMany}
          selectedImage={selectedImage}
        />
      );
    }
    if (toolId === "scheme") {
      return <SchemeTool onAdd={onAdd} selectedImage={selectedImage} />;
    }
    if (toolId === SHADER_TOOL_ID) {
      return (
        <ShaderTool
          editing={editing}
          frame={frame}
          onAdd={onAdd}
          onAddLive={onAddShader}
          selectedImage={selectedImage}
        />
      );
    }
    const Stage3d = STAGE_TOOLS[toolId];
    if (Stage3d) {
      return (
        <Stage3d
          editing={editing}
          frame={frame}
          onAdd={onAdd}
          selectedImage={selectedImage}
        />
      );
    }
    if (toolId === "type-scale") {
      return (
        <TypeScaleTool onAdd={onAddComposition} onApply={frame?.onApplyType} />
      );
    }
    if (toolId === "ramps") {
      return (
        <RampTool
          onAdd={onAdd}
          palette={
            entries.length > 0
              ? entries
              : DEFAULT_PALETTE.map((value) => ({ name: "", value }))
          }
        />
      );
    }
    const tool = imageTool ?? IMAGE_TOOLS[0];
    return tool ? (
      <ImageToolView
        editing={editingFor(editing, tool.id)}
        frame={frame}
        key={tool.id}
        onAdd={onAdd}
        onAddComposition={onAddComposition}
        onResize={size.startResize}
        onResizeReset={size.reset}
        onValues={(values) => {
          rememberValues(tool.id, values);
          setByTool((was) => ({ ...was, [tool.id]: values }));
        }}
        palette={palette}
        selectedImage={selectedImage}
        tool={tool}
        values={byTool[tool.id] ?? lastOf(tool.id, tool.params)}
      />
    ) : null;
  };

  return (
    <aside
      aria-label="Studio"
      className={[
        "studio",
        drag.dragging ? "studio--dragging" : "",
        docked ? `studio--docked studio--docked-${dock.dock}` : "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-dock={dock.dock}
      // Docked, the side and full height come from the stylesheet and only
      // the width is the panel's own; floating, it sits where it was dragged.
      style={
        docked
          ? { ...size.style, ...dock.style }
          : { ...drag.style, ...size.style }
      }
    >
      <header className="studio__head" {...(docked ? {} : drag.handleProps)}>
        <GripVertical aria-hidden className="studio__grip" size={14} />
        <strong>Studio</strong>
        {foldable ? (
          <button
            aria-expanded={listOpen}
            className="studio__pick"
            onClick={() => setListOpen((open) => !open)}
            title={listOpen ? "Hide the tools" : "Show the tools"}
            type="button"
          >
            {current?.name ?? "Tools"}
            <ChevronDown aria-hidden size={14} />
          </button>
        ) : null}
        {frame ? <span className="studio__brand">for {frame.name}</span> : null}
        <StudioBrandPick />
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
        <button
          aria-label="Close the Studio"
          className="studio__icon"
          onClick={onClose}
          type="button"
        >
          <X size={15} />
        </button>
      </header>
      <div
        className={
          listOpen ? "studio__body" : "studio__body studio__body--folded"
        }
      >
        <nav className="studio__tools" hidden={!listOpen}>
          {GROUPS.map((group) => (
            <div className="studio__group" key={group}>
              <span className="studio__group-label">{group}</span>
              {STUDIO_TOOLS.filter((t) => t.group === group).map((t) => (
                <button
                  aria-pressed={t.id === current?.id}
                  key={t.id}
                  onClick={() => {
                    setToolId(t.id);
                    if (foldable) {
                      setListOpen(false);
                    }
                  }}
                  title={t.blurb}
                  type="button"
                >
                  {t.name}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <section className="studio__main">{view()}</section>
      </div>
      {docked ? (
        <span
          aria-hidden
          className="studio__edge"
          onPointerDown={dock.startResize}
          title="Drag to set the width"
        />
      ) : null}
      <span
        aria-hidden
        className="studio__corner"
        onDoubleClick={size.reset}
        onPointerDown={size.startResize}
        title="Drag to resize · double-click to reset"
      />
    </aside>
  );
}
