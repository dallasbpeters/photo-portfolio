import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BoardFontPicker } from "../BoardFontPicker";
import { ColorWell } from "../ColorWell";
import { isTransparent } from "../drawing/drawing";
import { duplicateSelection } from "./duplicate";
import type { AlignEdge, BooleanOp, Paint, SvgEditorEngine } from "./engine";
import { SvgEditorDocument } from "./SvgEditorDocument";
import { SvgEditorEffects } from "./SvgEditorEffects";
import { SvgEditorRotate } from "./SvgEditorRotate";
import { SvgEditorShapeStyle } from "./SvgEditorShapeStyle";
import { SvgEditorTextTransform } from "./SvgEditorTextTransform";
import { setKeepProportions, useKeepProportions } from "./scale";

/**
 * The editor's side panel: the selected shapes' paint, then what can be
 * done with them. Each control is there only when it can act on the
 * selection, so the panel says what is possible without greyed-out rows.
 */

const BOOLEANS: { label: string; op: BooleanOp; title: string }[] = [
  { label: "Unite", op: "unite", title: "Join the shapes into one" },
  {
    label: "Subtract",
    op: "subtract",
    title: "Take the shapes above away from the bottom one",
  },
  {
    label: "Intersect",
    op: "intersect",
    title: "Keep only where they overlap",
  },
  { label: "Exclude", op: "exclude", title: "Keep only where they don't" },
  { label: "Divide", op: "divide", title: "Cut them into separate pieces" },
];

/** Edges and centres, across then down, as the buttons read. */
const ALIGNS: [AlignEdge, string][] = [
  ["left", "Left"],
  ["center", "Centre"],
  ["right", "Right"],
  ["top", "Top"],
  ["middle", "Middle"],
  ["bottom", "Bottom"],
];

const FONT_WEIGHTS: [string, string][] = [
  ["normal", "Regular"],
  ["500", "Medium"],
  ["600", "Semibold"],
  ["bold", "Bold"],
];

const paintOrNull = (value: string): string | null =>
  !value || isTransparent(value) || value === "none" ? null : value;

/** Whether a corner drag keeps the selection's proportions (scale.ts). */
function KeepProportions() {
  const keep = useKeepProportions();
  return (
    <section className="svg-editor-panel__section">
      <p className="svg-editor-panel__heading">Scale</p>
      <label className="svg-editor-panel__field">
        <input
          checked={keep}
          onChange={(e) => setKeepProportions(e.target.checked)}
          type="checkbox"
        />
        <span>Keep proportions</span>
      </label>
      <p className="svg-editor-panel__hint">
        Drag a corner of the selection. Hold Shift to do the opposite for one
        drag.
      </p>
    </section>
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
  const run = (done: boolean, message: string) => {
    if (!done) {
      onFailed(message);
    }
  };
  const { text } = engine;
  return (
    <div className="svg-editor-panel">
      <SvgEditorDocument engine={engine} />
      {text ? (
        <section className="svg-editor-panel__section">
          <p className="svg-editor-panel__heading">Font</p>
          {/* The same font picker as the board's text and the Studio. */}
          <BoardFontPicker
            onChange={(value) => engine.setTextFont(value)}
            value={
              typeof text.data?.fontRef === "string"
                ? text.data.fontRef
                : String(text.fontFamily ?? "") || null
            }
          />
          <label className="svg-editor-panel__field">
            <span>Size</span>
            <input
              className="svg-editor-panel__number"
              min={1}
              onChange={(e) =>
                engine.setTextStyle({ fontSize: Number(e.target.value) })
              }
              type="number"
              value={Math.round(Number(text.fontSize) || 0)}
            />
          </label>
          <label className="svg-editor-panel__field">
            <span>Weight</span>
            <select
              className="svg-editor-panel__number"
              onChange={(e) =>
                engine.setTextStyle({ fontWeight: e.target.value })
              }
              value={String(text.fontWeight ?? "normal")}
            >
              {FONT_WEIGHTS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </section>
      ) : null}
      <SvgEditorTextTransform engine={engine} />
      {engine.hasText ? (
        <section className="svg-editor-panel__section">
          <Button
            onClick={async () => {
              const { converted, missing } = await engine.outlineText();
              if (missing.length > 0) {
                toast.error(
                  `Couldn't find ${missing.join(", ")} to outline. That text is left as text.`
                );
              } else if (converted > 0) {
                toast.success(
                  converted === 1
                    ? "Text turned into shapes"
                    : `${converted} texts turned into shapes`
                );
              }
            }}
            size="xs"
            title="Turn the text into shapes, so it looks the same wherever the SVG is shown. It can't be retyped after."
            variant="outline"
          >
            Convert to outlines
          </Button>
          <p className="svg-editor-panel__hint">
            On the board, live text only shows in its font where that font is
            installed. Outlines look the same everywhere.
          </p>
        </section>
      ) : null}
      {count > 0 ? (
        <section className="svg-editor-panel__section">
          <p className="svg-editor-panel__heading">Rotate</p>
          <SvgEditorRotate engine={engine} />
        </section>
      ) : null}
      {count > 0 ? <KeepProportions /> : null}
      {paint ? (
        <section className="svg-editor-panel__section">
          <p className="svg-editor-panel__heading">Paint</p>
          <ColorWell
            allowNone
            label="Fill"
            noVars
            onChange={(fill) => engine.setPaint({ fill: paintOrNull(fill) })}
            value={paint.fill ?? "transparent"}
          />
          <ColorWell
            allowNone
            label="Stroke"
            noVars
            onChange={(stroke) =>
              engine.setPaint({ stroke: paintOrNull(stroke) })
            }
            value={paint.stroke ?? "transparent"}
          />
          <label className="svg-editor-panel__field">
            <span>Stroke width</span>
            <input
              className="svg-editor-panel__number"
              min={0}
              onChange={(e) =>
                engine.setPaint({ strokeWidth: Number(e.target.value) || 0 })
              }
              step={0.5}
              type="number"
              value={Number(paint.strokeWidth.toFixed(2))}
            />
          </label>
          <SvgEditorShapeStyle engine={engine} />
          <label className="svg-editor-panel__field">
            <span>Opacity</span>
            <input
              className="svg-editor-panel__number"
              max={100}
              min={0}
              onChange={(e) =>
                engine.setPaint({ opacity: Number(e.target.value) / 100 })
              }
              type="number"
              value={Math.round(paint.opacity * 100)}
            />
          </label>
        </section>
      ) : (
        <p className="svg-editor-panel__hint">
          Select a shape to change its fill and stroke. Shift-click adds to the
          selection. Drag the round handle above a selection to rotate; Shift
          turns in 15° steps. With Points, C cuts a path at the selected points
          and ⌘J joins two end points.
        </p>
      )}

      <SvgEditorEffects engine={engine} />

      {count >= 2 ? (
        <section className="svg-editor-panel__section">
          <p className="svg-editor-panel__heading">Combine</p>
          <div className="svg-editor-panel__grid">
            {BOOLEANS.map(({ label, op, title }) => (
              <Button
                key={op}
                onClick={() =>
                  run(engine.combine(op), "Combine works on paths only")
                }
                size="xs"
                title={title}
                variant="outline"
              >
                {label}
              </Button>
            ))}
          </div>
        </section>
      ) : null}

      {count > 0 ? (
        <section className="svg-editor-panel__section">
          <p className="svg-editor-panel__heading">Clip and mask</p>
          <div className="svg-editor-panel__grid">
            {count >= 2 ? (
              <>
                <Button
                  onClick={async () => {
                    const problem = await engine.clip();
                    if (problem) {
                      onFailed(problem);
                    }
                  }}
                  size="xs"
                  title="The top shape or text cuts the rest to its outline: put text over an image and Clip to fill the letters with it"
                  variant="outline"
                >
                  Clip
                </Button>
                <Button
                  onClick={() => run(engine.mask(), "Select two or more")}
                  size="xs"
                  title="The top item shows the rest where it is light"
                  variant="outline"
                >
                  Mask
                </Button>
              </>
            ) : null}
            <Button
              onClick={() =>
                run(engine.release(), "Select a clipped or masked group")
              }
              size="xs"
              title="Take the clip or mask off, keeping the shapes"
              variant="outline"
            >
              Release
            </Button>
          </div>
        </section>
      ) : null}

      {count > 0 ? (
        <section className="svg-editor-panel__section">
          <p className="svg-editor-panel__heading">Align</p>
          <div className="svg-editor-panel__grid svg-editor-panel__grid--three">
            {ALIGNS.map(([edge, label]) => (
              <Button
                key={edge}
                onClick={() => engine.align(edge)}
                size="xs"
                title={
                  count >= 2
                    ? `Align ${label.toLowerCase()} edges of the selection`
                    : `Align ${label.toLowerCase()} to the artboard`
                }
                variant="outline"
              >
                {label}
              </Button>
            ))}
          </div>
          <p className="svg-editor-panel__heading">Arrange</p>
          <div className="svg-editor-panel__grid">
            <Button
              onClick={() => engine.forward()}
              size="xs"
              variant="outline"
            >
              Forward
            </Button>
            <Button
              onClick={() => engine.backward()}
              size="xs"
              variant="outline"
            >
              Backward
            </Button>
            {count >= 2 ? (
              <Button
                onClick={() => engine.group()}
                size="xs"
                variant="outline"
              >
                Group
              </Button>
            ) : (
              <Button
                onClick={() => engine.ungroup()}
                size="xs"
                variant="outline"
              >
                Ungroup
              </Button>
            )}
            <Button
              onClick={() => duplicateSelection(engine)}
              size="xs"
              title="Duplicate (⌘D)"
              variant="outline"
            >
              Duplicate
            </Button>
            <Button
              onClick={() => engine.deleteSelection()}
              size="xs"
              variant="outline"
            >
              Delete
            </Button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
