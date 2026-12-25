import { ColorWell } from "../ColorWell";
import { isTransparent } from "../drawing/drawing";
import type { SvgEditorEngine } from "./engine";
import { type FillKind, fillOf, setFill } from "./fillStyle";

/**
 * The selection's fill: solid, or a gradient across it or out from its
 * middle (fillStyle.ts). Solid has one color; a gradient has its two ends.
 */

const KINDS: { label: string; value: FillKind }[] = [
  { label: "Solid", value: "solid" },
  { label: "Linear", value: "linear" },
  { label: "Radial", value: "radial" },
];

const colorOrNull = (value: string): string | null =>
  !value || isTransparent(value) || value === "none" ? null : value;

export function SvgEditorFill({ engine }: { engine: SvgEditorEngine }) {
  const fill = fillOf(engine);
  const kind = fill?.kind ?? "solid";
  const from = fill?.from ?? "#000000";
  const to = fill?.to ?? "#ffffff";
  return (
    <>
      <div className="svg-editor-segment">
        {KINDS.map((option) => (
          <button
            aria-pressed={kind === option.value}
            className="svg-editor-segment__option"
            key={option.value}
            onClick={() =>
              setFill(engine, {
                from,
                kind: option.value,
                // A first gradient runs from the fill to clear white.
                to: kind === "solid" ? "#ffffff" : to,
              })
            }
            type="button"
          >
            {option.label}
          </button>
        ))}
      </div>
      {kind === "solid" ? (
        <div className="svg-editor-paint__well">
          <ColorWell
            allowNone
            label="Fill"
            noVars
            onChange={(value) => engine.setPaint({ fill: colorOrNull(value) })}
            value={fill ? from : "transparent"}
          />
          Fill
        </div>
      ) : (
        <div className="svg-editor-paint">
          <div className="svg-editor-paint__well">
            <ColorWell
              label="Gradient start"
              noVars
              onChange={(value) => setFill(engine, { from: value, kind, to })}
              value={from}
            />
            Start
          </div>
          <div className="svg-editor-paint__well">
            <ColorWell
              label="Gradient end"
              noVars
              onChange={(value) => setFill(engine, { from, kind, to: value })}
              value={to}
            />
            End
          </div>
        </div>
      )}
    </>
  );
}
