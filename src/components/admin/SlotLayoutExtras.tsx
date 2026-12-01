import { useId } from "react";
import {
  type ConceptSlot,
  SLOT_DEFAULTS,
  SLOT_LIMITS,
} from "../../../config/conceptSlots.js";
import { Checkbox } from "../ui/checkbox";
import { NumberField } from "./ConceptControls";

type Change = (patch: Partial<ConceptSlot>) => void;

/**
 * A grid's tracks, as Framer sets them: a column count or a minimum column
 * width (as many as fit), rows set out ahead or added as needed, a fixed
 * row height, and the gap between rows.
 */
export function GridTrackFields({
  onChange,
  slot,
}: {
  onChange: Change;
  slot: ConceptSlot;
}) {
  return (
    <>
      {slot.columnMin ? null : (
        <NumberField
          label="Columns"
          max={SLOT_LIMITS.columns[1]}
          min={SLOT_LIMITS.columns[0]}
          onChange={(columns) => onChange({ columns })}
          value={slot.columns ?? SLOT_DEFAULTS.columns}
        />
      )}
      <NumberField
        label="Min column width"
        max={SLOT_LIMITS.columnMin[1]}
        onChange={(columnMin) => onChange({ columnMin })}
        value={slot.columnMin ?? 0}
      />
      <NumberField
        label="Rows"
        max={SLOT_LIMITS.rows[1]}
        min={0}
        onChange={(rows) => onChange({ rows: rows || undefined })}
        value={slot.rows ?? 0}
      />
      <NumberField
        label="Row height"
        max={SLOT_LIMITS.rowHeight[1]}
        onChange={(rowHeight) => onChange({ rowHeight })}
        value={slot.rowHeight ?? 0}
      />
    </>
  );
}

/** The gap between rows, for a grid or a wrapping row. */
export function RowGapField({
  onChange,
  slot,
}: {
  onChange: Change;
  slot: ConceptSlot;
}) {
  return (
    <NumberField
      label="Row gap"
      max={SLOT_LIMITS.rowGap[1]}
      onChange={(rowGap) => onChange({ rowGap })}
      value={slot.rowGap ?? slot.gap ?? SLOT_DEFAULTS.gap}
    />
  );
}

const SIDES = [
  ["paddingTop", "Top", "paddingY"],
  ["paddingRight", "Right", "paddingX"],
  ["paddingBottom", "Bottom", "paddingY"],
  ["paddingLeft", "Left", "paddingX"],
] as const;

/**
 * Padding: one value across and one down, or each side its own, as
 * Framer's padding toggles between them.
 */
export function SlotPaddingFields({
  onChange,
  show,
  slot,
}: {
  onChange: Change;
  /** Which axes the kit lets this slot change; per side needs both. */
  show: { x: boolean; y: boolean };
  slot: ConceptSlot;
}) {
  const sidesId = useId();
  const perSide = SIDES.some(([key]) => slot[key] !== undefined);
  const axis = (key: "paddingX" | "paddingY") =>
    slot[key] ?? SLOT_DEFAULTS[key];
  const both = show.x && show.y;
  return (
    <>
      {both ? (
        <label className="review-concepts__check" htmlFor={sidesId}>
          <Checkbox
            checked={perSide}
            id={sidesId}
            onChange={(event) =>
              onChange(
                Object.fromEntries(
                  SIDES.map(([key, , from]) => [
                    key,
                    event.target.checked ? axis(from) : undefined,
                  ])
                )
              )
            }
          />
          Padding per side
        </label>
      ) : null}
      {both && perSide ? (
        SIDES.map(([key, label, from]) => (
          <NumberField
            key={key}
            label={`Padding ${label.toLowerCase()}`}
            onChange={(value) => onChange({ [key]: value })}
            value={slot[key] ?? axis(from)}
          />
        ))
      ) : (
        <>
          {show.x ? (
            <NumberField
              label="Padding X"
              onChange={(paddingX) => onChange({ paddingX })}
              value={axis("paddingX")}
            />
          ) : null}
          {show.y ? (
            <NumberField
              label="Padding Y"
              onChange={(paddingY) => onChange({ paddingY })}
              value={axis("paddingY")}
            />
          ) : null}
        </>
      )}
    </>
  );
}

/** Clip content: hide what spills past the group's box. */
export function ClipField({
  onChange,
  slot,
}: {
  onChange: Change;
  slot: ConceptSlot;
}) {
  const id = useId();
  return (
    <label className="review-concepts__check" htmlFor={id}>
      <Checkbox
        checked={slot.clip ?? false}
        id={id}
        onChange={(event) =>
          onChange({ clip: event.target.checked || undefined })
        }
      />
      Clip content
    </label>
  );
}
