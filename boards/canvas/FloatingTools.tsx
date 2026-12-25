import type { BoardItem, BoardWire } from "../../types";
import { AutoplayToggle } from "../AutoplayToggle";
import { ShadowTool } from "../creative/ShadowTool";
import { BoardDrawTools } from "../drawing/BoardDrawTools";
import type { DrawStyle } from "../drawing/DrawToolbar";
import type { DrawTool } from "../drawing/drawing";
import { MaskControls } from "../drawing/MaskControls";
import type { MaskConfig } from "../drawing/mask";
import { shaderFrameInput } from "../io/shaderFrameInput";
import { NodeSettingsPanel } from "../panels/NodeSettingsPanel";
import { type ShaderActions, ShaderPanel } from "../shaders/ShaderPanel";
import { wiredImageFor } from "./wiredPreviews";
import "./FloatingTools.css";

/**
 * The tools that float over the canvas, near whatever is selected.
 *
 * Grouped because they share one rule: each belongs to the *selection* rather
 * than to the board, and each would be wrong drawn on top of its own subject.
 * MaskControls says so directly — "chrome on top of the very thing the mask has
 * to be judged against" — and the shader settings used to prove it, rendering
 * inside the item and covering up to 85% of the shader they were adjusting.
 *
 * Two placements, because two shapes. The brush and mask controls are a strip
 * of buttons and sit along the bottom. The shader panel is a panel: fifteen to
 * twenty controls across several groups, and anchored to the bottom it ran out
 * of room before reaching the last of them — the ink colors rendered correctly
 * and simply could not be scrolled to. It gets a full-height column down the
 * right, which has space for all of them and leaves the picture visible beside
 * it.
 */

export interface FloatingToolsProps {
  drawStyle: DrawStyle;
  drawTool: DrawTool | null;
  items: BoardItem[];
  onConfigChange: (itemId: string, config: Record<string, unknown>) => void;
  onMaskChange: (itemId: string, next: MaskConfig | null) => void;
  onStyle: (style: DrawStyle) => void;
  onTool: (tool: DrawTool | null) => void;
  selected: BoardItem | null;
  shaderActions: ShaderActions;
  wires: BoardWire[];
}

export function FloatingTools({
  drawStyle,
  drawTool,
  items,
  onConfigChange,
  shaderActions,
  onMaskChange,
  onStyle,
  onTool,
  selected,
  wires,
}: FloatingToolsProps) {
  return (
    <>
      <div className="floating-tools-bottom">
        <div className="floating-tools-bottom__content">
          <AutoplayToggle items={items} />
          <ShadowTool
            item={selected}
            onPatch={(patch) => {
              if (selected && patch.config) {
                onConfigChange(selected.id, patch.config);
              }
            }}
            variant="board"
          />
          <MaskControls onChange={onMaskChange} selected={selected} />
          <BoardDrawTools
            onConfigChange={onConfigChange}
            onStyle={onStyle}
            onTool={onTool}
            selected={selected}
            style={drawStyle}
            tool={drawTool}
          />
        </div>
      </div>

      {/* Both panels live in the one column and only one can be showing: each
          renders null unless the selected item is its own kind, and there is
          only ever one selection. A shader gets ShaderPanel, a generation node
          gets its model and parameters. */}
      <div className="floating-tools-side">
        <NodeSettingsPanel
          items={items}
          onConfigChange={onConfigChange}
          selected={selected}
          wires={wires}
        />
        <ShaderPanel
          imageUrl={
            selected ? wiredImageFor(selected.id, { items, wires }) : null
          }
          onConfigChange={onConfigChange}
          onCopyReact={shaderActions.copyReact}
          onDownload={shaderActions.download}
          onExport={shaderActions.export}
          resolveImage={(id) => shaderFrameInput(id, { items, wires })}
          selected={selected}
        />
      </div>
    </>
  );
}
