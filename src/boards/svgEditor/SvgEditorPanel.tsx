import type { IconSvgElement } from "@hugeicons/react";
import AlignBottomIcon from "@hugeicons-pro/core-stroke-sharp/AlignBottomIcon";
import AlignHorizontalCenterIcon from "@hugeicons-pro/core-stroke-sharp/AlignHorizontalCenterIcon";
import AlignLeftIcon from "@hugeicons-pro/core-stroke-sharp/AlignLeftIcon";
import AlignRightIcon from "@hugeicons-pro/core-stroke-sharp/AlignRightIcon";
import AlignTopIcon from "@hugeicons-pro/core-stroke-sharp/AlignTopIcon";
import AlignVerticalCenterIcon from "@hugeicons-pro/core-stroke-sharp/AlignVerticalCenterIcon";
import Copy01Icon from "@hugeicons-pro/core-stroke-sharp/Copy01Icon";
import CropIcon from "@hugeicons-pro/core-stroke-sharp/CropIcon";
import Delete02Icon from "@hugeicons-pro/core-stroke-sharp/Delete02Icon";
import GroupItemsIcon from "@hugeicons-pro/core-stroke-sharp/GroupItemsIcon";
import LayerBringForwardIcon from "@hugeicons-pro/core-stroke-sharp/LayerBringForwardIcon";
import LayerMask01Icon from "@hugeicons-pro/core-stroke-sharp/LayerMask01Icon";
import LayerSendBackwardIcon from "@hugeicons-pro/core-stroke-sharp/LayerSendBackwardIcon";
import SquareSplitHorizontalIcon from "@hugeicons-pro/core-stroke-sharp/SquareSplitHorizontalIcon";
import SquaresExcludeIcon from "@hugeicons-pro/core-stroke-sharp/SquaresExcludeIcon";
import SquaresIntersectIcon from "@hugeicons-pro/core-stroke-sharp/SquaresIntersectIcon";
import SquaresSubtractIcon from "@hugeicons-pro/core-stroke-sharp/SquaresSubtractIcon";
import SquaresUniteIcon from "@hugeicons-pro/core-stroke-sharp/SquaresUniteIcon";
import TextSquareIcon from "@hugeicons-pro/core-stroke-sharp/TextSquareIcon";
import UngroupItemsIcon from "@hugeicons-pro/core-stroke-sharp/UngroupItemsIcon";
import Unlink04Icon from "@hugeicons-pro/core-stroke-sharp/Unlink04Icon";
import { toast } from "sonner";
import { OptionSelect } from "../../components/ui/option-select";
import { BoardFontPicker } from "../BoardFontPicker";
import { ColorWell } from "../ColorWell";
import { isTransparent } from "../drawing/drawing";
import { duplicateSelection } from "./duplicate";
import type { AlignEdge, BooleanOp, Paint, SvgEditorEngine } from "./engine";
import { dashOf, setDash } from "./fillStyle";
import { setLetterSpacing, spacingOf } from "./letterSpacing";
import { SvgEditorEffects } from "./SvgEditorEffects";
import { SvgEditorFill } from "./SvgEditorFill";
import { ActionRow, IconAction, PanelSection } from "./SvgEditorKit";
import { SvgEditorShapeStyle } from "./SvgEditorShapeStyle";
import { SvgEditorTextTransform } from "./SvgEditorTextTransform";
import { NumberField, SvgEditorTransform } from "./SvgEditorTransform";

/**
 * The Properties tab of the editor's right panel: the selection's
 * appearance, then where it is, its text, how it lines up and what can be
 * made of it. Each section is there only when it can act on the selection,
 * and folds away when it isn't wanted.
 */

const BOOLEANS: { icon: IconSvgElement; label: string; op: BooleanOp }[] = [
  { icon: SquaresUniteIcon, label: "Unite: join into one shape", op: "unite" },
  {
    icon: SquaresSubtractIcon,
    label: "Subtract: take the top shapes away from the bottom one",
    op: "subtract",
  },
  {
    icon: SquaresIntersectIcon,
    label: "Intersect: keep only where they overlap",
    op: "intersect",
  },
  {
    icon: SquaresExcludeIcon,
    label: "Exclude: keep only where they don't overlap",
    op: "exclude",
  },
  {
    icon: SquareSplitHorizontalIcon,
    label: "Divide: cut into separate pieces",
    op: "divide",
  },
];

const ALIGNS: { edge: AlignEdge; icon: IconSvgElement; name: string }[] = [
  { edge: "left", icon: AlignLeftIcon, name: "left" },
  { edge: "center", icon: AlignHorizontalCenterIcon, name: "centre" },
  { edge: "right", icon: AlignRightIcon, name: "right" },
  { edge: "top", icon: AlignTopIcon, name: "top" },
  { edge: "middle", icon: AlignVerticalCenterIcon, name: "middle" },
  { edge: "bottom", icon: AlignBottomIcon, name: "bottom" },
];

const FONT_WEIGHTS: [string, string][] = [
  ["normal", "Regular"],
  ["500", "Medium"],
  ["600", "Semibold"],
  ["bold", "Bold"],
];

const paintOrNull = (value: string): string | null =>
  !value || isTransparent(value) || value === "none" ? null : value;

function Appearance({
  engine,
  paint,
}: {
  engine: SvgEditorEngine;
  paint: Paint;
}) {
  return (
    <PanelSection title="Appearance">
      <SvgEditorFill engine={engine} />
      <div className="svg-editor-paint__well">
        <ColorWell
          allowNone
          label="Stroke"
          noVars
          onChange={(stroke) =>
            engine.setPaint({ stroke: paintOrNull(stroke) })
          }
          value={paint.stroke ?? "transparent"}
        />
        Stroke
      </div>
      <div className="svg-editor-fields">
        <NumberField
          label="Stroke"
          onApply={(strokeWidth) =>
            engine.setPaint({ strokeWidth: Math.max(0, strokeWidth) })
          }
          suffix="px"
          value={paint.strokeWidth}
        />
        <NumberField
          label="Opacity"
          onApply={(opacity) =>
            engine.setPaint({
              opacity: Math.min(100, Math.max(0, opacity)) / 100,
            })
          }
          suffix="%"
          value={Math.round(paint.opacity * 100)}
        />
        {paint.stroke ? (
          <NumberField
            label="Dash"
            onApply={(length) => setDash(engine, Math.max(0, length))}
            suffix="px"
            value={dashOf(engine)}
          />
        ) : null}
      </div>
      <SvgEditorShapeStyle engine={engine} />
    </PanelSection>
  );
}

function Typography({ engine }: { engine: SvgEditorEngine }) {
  const { text } = engine;
  return (
    <PanelSection title="Typography">
      {text ? (
        <>
          {/* The same font picker as the board's text and the Studio. */}
          <BoardFontPicker
            onChange={(value) => engine.setTextFont(value)}
            value={
              typeof text.data?.fontRef === "string"
                ? text.data.fontRef
                : String(text.fontFamily ?? "") || null
            }
          />
          <div className="svg-editor-fields">
            <NumberField
              label="Size"
              onApply={(fontSize) =>
                fontSize > 0 && engine.setTextStyle({ fontSize })
              }
              suffix="px"
              value={Number(text.fontSize) || 0}
            />
            <div className="svg-editor-field">
              <span className="svg-editor-field__label">Weight</span>
              <OptionSelect
                aria-label="Weight"
                onValueChange={(next) =>
                  engine.setTextStyle({ fontWeight: next })
                }
                options={FONT_WEIGHTS.map(([value, label]) => ({
                  label,
                  value,
                }))}
                size="sm"
                tone="inherit"
                value={String(text.fontWeight ?? "normal")}
              />
            </div>
            <NumberField
              label="Spacing"
              onApply={(value) => setLetterSpacing(engine, value)}
              suffix="px"
              value={spacingOf(text)}
            />
          </div>
        </>
      ) : null}
      <SvgEditorTextTransform engine={engine} />
      <ActionRow>
        <IconAction
          icon={TextSquareIcon}
          label="Convert text to outlines: it looks the same everywhere, but can't be retyped"
          onClick={async () => {
            const { converted, missing } = await engine.outlineText();
            if (missing.length > 0) {
              toast.error(
                `Couldn't find ${missing.join(", ")} to outline, so that text is left as text. An Adobe font needs to be on in Creative Cloud on this computer, and the app or Chrome open.`
              );
            } else if (converted > 0) {
              toast.success(
                converted === 1
                  ? "Text turned into shapes"
                  : `${converted} texts turned into shapes`
              );
            }
          }}
        />
      </ActionRow>
    </PanelSection>
  );
}

function Arrange({
  count,
  engine,
}: {
  count: number;
  engine: SvgEditorEngine;
}) {
  const to = count >= 2 ? "edges of the selection" : "the artboard";
  return (
    <PanelSection title="Align and arrange">
      <ActionRow>
        {ALIGNS.map(({ edge, icon, name }) => (
          <IconAction
            icon={icon}
            key={edge}
            label={`Align ${name} to ${to}`}
            onClick={() => engine.align(edge)}
          />
        ))}
      </ActionRow>
      <ActionRow>
        <IconAction
          icon={LayerBringForwardIcon}
          label="Bring forward"
          onClick={() => engine.forward()}
        />
        <IconAction
          icon={LayerSendBackwardIcon}
          label="Send backward"
          onClick={() => engine.backward()}
        />
        {count >= 2 ? (
          <IconAction
            icon={GroupItemsIcon}
            label="Group (⌘G)"
            onClick={() => engine.group()}
          />
        ) : (
          <IconAction
            icon={UngroupItemsIcon}
            label="Ungroup"
            onClick={() => engine.ungroup()}
          />
        )}
        <IconAction
          icon={Copy01Icon}
          label="Duplicate (⌘D)"
          onClick={() => duplicateSelection(engine)}
        />
        <IconAction
          icon={Delete02Icon}
          label="Delete"
          onClick={() => engine.deleteSelection()}
        />
      </ActionRow>
    </PanelSection>
  );
}

function Combine({
  count,
  engine,
  onFailed,
}: {
  count: number;
  engine: SvgEditorEngine;
  onFailed: (message: string) => void;
}) {
  return (
    <PanelSection title="Pathfinder and clip">
      {count >= 2 ? (
        <ActionRow>
          {BOOLEANS.map(({ icon, label, op }) => (
            <IconAction
              icon={icon}
              key={op}
              label={label}
              onClick={() => {
                if (!engine.combine(op)) {
                  onFailed("Combine works on paths only");
                }
              }}
            />
          ))}
        </ActionRow>
      ) : null}
      <ActionRow>
        {count >= 2 ? (
          <>
            <IconAction
              icon={CropIcon}
              label="Clip: the top shape or text cuts the rest to its outline"
              onClick={async () => {
                const problem = await engine.clip();
                if (problem) {
                  onFailed(problem);
                }
              }}
            />
            <IconAction
              icon={LayerMask01Icon}
              label="Mask: the top item shows the rest where it is light"
              onClick={() => {
                if (!engine.mask()) {
                  onFailed("Select two or more");
                }
              }}
            />
          </>
        ) : null}
        <IconAction
          icon={Unlink04Icon}
          label="Release the clip or mask, keeping the shapes"
          onClick={() => {
            if (!engine.release()) {
              onFailed("Select a clipped or masked group");
            }
          }}
        />
      </ActionRow>
    </PanelSection>
  );
}

export function SvgEditorPanel({
  count,
  engine,
  onFailed,
  paint,
}: {
  /** How many items are selected, at the level a click selects them. */
  count: number;
  engine: SvgEditorEngine;
  onFailed: (message: string) => void;
  paint: Paint | null;
}) {
  if (count === 0 && !paint) {
    return (
      <p className="svg-editor-panel__hint">
        Select a shape to change it. Shift-click adds to the selection.
        Right-click a shape or a point for more.
      </p>
    );
  }
  return (
    <div className="svg-editor-panel">
      {paint ? <Appearance engine={engine} paint={paint} /> : null}
      {count > 0 ? (
        <PanelSection title="Transform">
          <SvgEditorTransform engine={engine} />
        </PanelSection>
      ) : null}
      {engine.hasText ? <Typography engine={engine} /> : null}
      {count > 0 ? <Arrange count={count} engine={engine} /> : null}
      {count > 0 ? (
        <Combine count={count} engine={engine} onFailed={onFailed} />
      ) : null}
      {count > 0 ? (
        <PanelSection title="Effects">
          <SvgEditorEffects engine={engine} />
        </PanelSection>
      ) : null}
    </div>
  );
}
