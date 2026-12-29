import { HugeiconsIcon } from "@hugeicons/react";
import RefreshIcon from "@hugeicons-pro/core-stroke-standard/RefreshIcon";
import { useEffect, useMemo, useState } from "react";
import { isNeutral } from "../adjustments";
import {
  type CanvasTransform,
  fitWithin,
  isNeutralTransform,
  NO_TRANSFORM,
  rotatedSize,
} from "../engine/export";
import { useExtraLooks } from "../savedLooks";
import { useEditorExport } from "../useEditorExport";
import { useEditState } from "../useEditState";
import { useMagicEraser } from "../useMagicEraser";
import { usePhotoPipeline } from "../usePhotoPipeline";
import { AdjustmentPanel } from "./AdjustmentPanel";
import { CropPanel } from "./CropPanel";
import { EditorCanvas } from "./EditorCanvas";
import { EditorRail } from "./EditorRail";
import { EraseOverlay } from "./EraseOverlay";
import { ErasePanel } from "./ErasePanel";
import { ExportPanel } from "./ExportPanel";
import { LooksPanel } from "./LooksPanel";
import { TOOLS, type ToolId } from "./tools";

export interface PhotoEditorShellProps {
  imageUrl: string;
  initialTool?: ToolId;
  onClose: () => void;
  /** Receives the graded image. Resolve to close, reject to keep the editor open. */
  onSave: (blob: Blob, extension: string) => Promise<void>;
  title: string;
}

/**
 * Composes the editor: a rail, a contextual panel, and the photograph.
 *
 * Deliberately holds no grading logic of its own — the GL lifecycle lives in
 * usePhotoPipeline, the edit and its relationship to the looks in useEditState,
 * and encoding in useEditorExport.
 */
export function PhotoEditorShell({
  imageUrl,
  initialTool = "looks",
  title,
  onClose,
  onSave,
}: PhotoEditorShellProps) {
  const [tool, setTool] = useState<ToolId>(initialTool);
  const [showOriginal, setShowOriginal] = useState(false);
  const [transform, setTransform] = useState<CanvasTransform>(NO_TRANSFORM);

  const {
    edit,
    activeLook,
    lookStrength,
    setValue,
    chooseLook,
    setLookStrength,
    reset,
  } = useEditState();
  const looks = useExtraLooks();
  const eraser = useMagicEraser(imageUrl);

  const { canvasRef, isReady, loadError, dimensions, render } =
    usePhotoPipeline(eraser.source, edit, showOriginal);

  const { settings, setSettings, estimatedSize, isSaving, save } =
    useEditorExport(
      canvasRef,
      edit,
      showOriginal,
      isReady,
      tool === "export",
      render,
      onSave,
      transform
    );

  const dirty =
    eraser.hasErased || !(isNeutral(edit) && isNeutralTransform(transform));

  const handleReset = () => {
    reset();
    setTransform(NO_TRANSFORM);
    eraser.reset();
  };

  // Hold \ to compare, the way every darkroom tool does it.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "\\") {
        setShowOriginal(true);
      }
      if (e.key === "Escape" && !isSaving) {
        onClose();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === "\\") {
        setShowOriginal(false);
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [isSaving, onClose]);

  const exportedSize = useMemo(() => {
    const { height: rotHeight, width: rotWidth } = rotatedSize(
      dimensions.width,
      dimensions.height,
      transform.rotation
    );
    if (transform.crop) {
      return fitWithin(
        Math.max(1, Math.round(rotWidth * transform.crop.width)),
        Math.max(1, Math.round(rotHeight * transform.crop.height)),
        settings.maxDimension
      );
    }
    return fitWithin(rotWidth, rotHeight, settings.maxDimension);
  }, [dimensions, settings.maxDimension, transform]);

  // Controls freeze while comparing, so a stray drag is never attributed to the
  // "original" the user is looking at.
  const isDisabled = showOriginal;
  const isAdjustmentTool =
    tool !== "looks" &&
    tool !== "export" &&
    tool !== "crop" &&
    tool !== "erase";
  const isCropActive = tool === "crop";

  return (
    <div className="fixed inset-0 z-100 flex h-full bg-black text-white">
      <EditorRail active={tool} onClose={onClose} onSelect={setTool} />

      <aside className="flex w-69 shrink-0 flex-col border-white/[0.07] border-r">
        <header className="flex h-12 shrink-0 items-center border-white/[0.07] border-b px-5">
          <h2 className="text-sm text-white/90 uppercase tracking-stamped">
            {TOOLS.find((t) => t.id === tool)?.label}
          </h2>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-3">
          {tool === "looks" ? (
            <LooksPanel
              active={activeLook}
              brandLooks={looks.brands}
              canSave={!isNeutral(edit)}
              onChoose={chooseLook}
              onDelete={(look) => looks.remove(look.id)}
              onSave={async (name) => {
                chooseLook(await looks.save(name, edit));
              }}
              onStrength={setLookStrength}
              savedLooks={looks.savedLooks}
              strength={lookStrength}
            />
          ) : null}

          {tool === "export" ? (
            <ExportPanel
              estimatedSize={estimatedSize}
              height={exportedSize.height}
              onChange={setSettings}
              settings={settings}
              width={exportedSize.width}
            />
          ) : null}

          {tool === "crop" ? (
            <CropPanel
              isDisabled={isDisabled}
              onChange={setTransform}
              transform={transform}
            />
          ) : null}

          {tool === "erase" ? (
            <ErasePanel
              brush={eraser.brush}
              canUndo={eraser.canUndo}
              hasMarks={eraser.strokes.length > 0}
              isDisabled={isDisabled || !isReady}
              isErasing={eraser.isErasing}
              onBrush={eraser.setBrush}
              onClear={eraser.clear}
              onErase={() => void eraser.erase(dimensions)}
              onUndo={eraser.undo}
            />
          ) : null}

          {isAdjustmentTool ? (
            <AdjustmentPanel
              edit={edit}
              groupId={tool}
              isDisabled={isDisabled}
              onChange={setValue}
            />
          ) : null}
        </div>

        <footer className="flex h-14 shrink-0 items-center gap-2 border-white/[0.07] border-t px-5">
          <button
            className="flex items-center gap-1.5 text-sm text-white/90 uppercase transition-colors hover:text-white disabled:pointer-events-none disabled:opacity-60"
            disabled={!dirty}
            onClick={handleReset}
            type="button"
          >
            <HugeiconsIcon icon={RefreshIcon} size={13} />
            Reset
          </button>
          <div className="flex-1" />
          <button
            className="h-8 bg-white px-4 text-black text-sm uppercase transition-colors hover:bg-white/85 disabled:pointer-events-none disabled:bg-white/15 disabled:text-white/90"
            disabled={!isReady || isSaving || !dirty || eraser.isErasing}
            onClick={() => void save()}
            type="button"
          >
            {isSaving ? "Saving" : "Save"}
          </button>
        </footer>
      </aside>

      <EditorCanvas
        canCompare={dirty}
        canvasRef={canvasRef}
        dimensions={dimensions}
        isCropActive={isCropActive}
        isReady={isReady}
        loadError={loadError}
        onCompareChange={setShowOriginal}
        onTransformChange={setTransform}
        overlay={
          tool === "erase" ? (
            <EraseOverlay
              brush={eraser.brush}
              canvasRef={canvasRef}
              isDisabled={isDisabled || eraser.isErasing}
              onStroke={eraser.addStroke}
              strokes={eraser.strokes}
            />
          ) : null
        }
        showOriginal={showOriginal}
        title={title}
        transform={transform}
      />
    </div>
  );
}
