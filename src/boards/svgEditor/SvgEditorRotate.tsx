import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { SvgEditorEngine } from "./engine";
import { rotateSelection } from "./rotate";

/**
 * The selection turned by an exact amount: a quarter turn either way, or any
 * angle typed in. Each turn is one undoable step.
 */
export function SvgEditorRotate({ engine }: { engine: SvgEditorEngine }) {
  const [angle, setAngle] = useState("15");
  const by = Number(angle);
  return (
    <fieldset className="svg-editor__rotate">
      <Button
        onClick={() => rotateSelection(engine, -90)}
        size="xs"
        title="Turn left a quarter"
        variant="ghost"
      >
        −90°
      </Button>
      <Button
        onClick={() => rotateSelection(engine, 90)}
        size="xs"
        title="Turn right a quarter"
        variant="ghost"
      >
        +90°
      </Button>
      <input
        aria-label="Angle to turn by, in degrees"
        className="svg-editor__rotate-angle"
        inputMode="decimal"
        onChange={(e) => setAngle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && Number.isFinite(by)) {
            rotateSelection(engine, by);
          }
        }}
        value={angle}
      />
      <Button
        disabled={!Number.isFinite(by) || by === 0}
        onClick={() => rotateSelection(engine, by)}
        size="xs"
        title="Turn the selection by this many degrees (negative turns left)"
        variant="ghost"
      >
        Rotate
      </Button>
    </fieldset>
  );
}
