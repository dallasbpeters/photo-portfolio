import FlipHorizontalIcon from "@hugeicons-pro/core-stroke-sharp/FlipHorizontalIcon";
import FlipVerticalIcon from "@hugeicons-pro/core-stroke-sharp/FlipVerticalIcon";
import Link01Icon from "@hugeicons-pro/core-stroke-sharp/Link01Icon";
import RotateLeft01Icon from "@hugeicons-pro/core-stroke-sharp/RotateLeft01Icon";
import RotateRight01Icon from "@hugeicons-pro/core-stroke-sharp/RotateRight01Icon";
import Unlink01Icon from "@hugeicons-pro/core-stroke-sharp/Unlink01Icon";
import { useState } from "react";
import type { SvgEditorEngine } from "./engine";
import { rotateSelection } from "./rotate";
import { ActionRow, IconAction } from "./SvgEditorKit";
import { setKeepProportions, useKeepProportions } from "./scale";
import {
  type Box,
  flipSelection,
  selectionBox,
  setSelectionBox,
} from "./transform";

/**
 * Where the selection is and how big, as numbers to type over; then turn and
 * flip. A typed number is applied on Enter or when the field is left, so a
 * half-typed value never moves anything.
 */

const round = (n: number) => Math.round(n * 100) / 100;

/** A number field that keeps what is typed until it is applied. */
export function NumberField({
  label,
  onApply,
  suffix,
  value,
}: {
  label: string;
  onApply: (value: number) => void;
  suffix?: string;
  value: number;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const apply = () => {
    if (draft === null) {
      return;
    }
    const n = Number(draft);
    setDraft(null);
    if (draft.trim() !== "" && Number.isFinite(n) && n !== value) {
      onApply(n);
    }
  };
  return (
    <label className="svg-editor-field">
      <span className="svg-editor-field__label">{label}</span>
      <input
        className="svg-editor-field__input"
        inputMode="decimal"
        onBlur={apply}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            apply();
          } else if (e.key === "Escape") {
            setDraft(null);
          }
        }}
        value={draft ?? String(round(value))}
      />
      {suffix ? (
        <span className="svg-editor-field__suffix">{suffix}</span>
      ) : null}
    </label>
  );
}

export function SvgEditorTransform({ engine }: { engine: SvgEditorEngine }) {
  const keep = useKeepProportions();
  const box = selectionBox(engine);
  if (!box) {
    return null;
  }
  const set = (next: Partial<Box>) => setSelectionBox(engine, next, keep);
  return (
    <>
      <div className="svg-editor-fields">
        <NumberField label="X" onApply={(x) => set({ x })} value={box.x} />
        <NumberField label="Y" onApply={(y) => set({ y })} value={box.y} />
        <NumberField
          label="W"
          onApply={(width) => set({ width })}
          value={box.width}
        />
        <NumberField
          label="H"
          onApply={(height) => set({ height })}
          value={box.height}
        />
      </div>
      <ActionRow>
        <IconAction
          icon={keep ? Link01Icon : Unlink01Icon}
          label={
            keep
              ? "Keeping proportions: width and height change together"
              : "Width and height change on their own"
          }
          onClick={() => setKeepProportions(!keep)}
          pressed={keep}
        />
        <IconAction
          icon={FlipHorizontalIcon}
          label="Flip side to side"
          onClick={() => flipSelection(engine, "horizontal")}
        />
        <IconAction
          icon={FlipVerticalIcon}
          label="Flip top to bottom"
          onClick={() => flipSelection(engine, "vertical")}
        />
        <IconAction
          icon={RotateLeft01Icon}
          label="Turn left 90°"
          onClick={() => rotateSelection(engine, -90)}
        />
        <IconAction
          icon={RotateRight01Icon}
          label="Turn right 90°"
          onClick={() => rotateSelection(engine, 90)}
        />
      </ActionRow>
      <div className="svg-editor-fields">
        <NumberField
          label="Turn by"
          // Back to 0 after each turn, so the same angle can be applied again.
          onApply={(by) => rotateSelection(engine, by)}
          suffix="°"
          value={0}
        />
      </div>
    </>
  );
}
