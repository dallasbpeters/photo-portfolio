import { useEffect, useId, useState } from "react";
import {
  type ConceptSlot,
  cleanColumnWidths,
  SLOT_DEFAULTS,
  SLOT_LIMITS,
} from "../../../config/conceptSlots.js";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import { ConceptField, NumberField } from "./ConceptControls";
import { Segmented } from "./Segmented";

type Change = (patch: Partial<ConceptSlot>) => void;

/** Column widths by shape, for two and three columns; equal is none. */
const SHAPES: Record<
  number,
  { label: string; title: string; widths: string }[]
> = {
  2: [
    { label: "2:1", title: "Wider first", widths: "2fr 1fr" },
    { label: "1:2", title: "Wider second", widths: "1fr 2fr" },
    {
      label: "Side",
      title: "A 320px sidebar, then the rest",
      widths: "320px 1fr",
    },
    {
      label: "Side ›",
      title: "The rest, then a 320px sidebar",
      widths: "1fr 320px",
    },
  ],
  3: [
    { label: "1:2:1", title: "Wider middle", widths: "1fr 2fr 1fr" },
    { label: "2:1:1", title: "Wider first", widths: "2fr 1fr 1fr" },
    { label: "1:1:2", title: "Wider last", widths: "1fr 1fr 2fr" },
  ],
};
const EQUAL = "equal";
/** Keys for the drawn columns, one per column up to the most a grid has. */
const COLUMN_KEYS = Array.from({ length: 12 }, (_, i) => `column-${i + 1}`);
const COUNTS = ["1", "2", "3", "4", "5", "6"] as const;
const AUTO_FIT = "fit";
const COUNT = "count";

/** The grid's columns drawn as bars, so their shape shows before the page. */
function ColumnsPicture({ slot }: { slot: ConceptSlot }) {
  const count = slot.columnMin ? 4 : (slot.columns ?? SLOT_DEFAULTS.columns);
  const template = slot.columnMin
    ? "repeat(4, minmax(0, 1fr))"
    : (slot.columnWidths ?? `repeat(${count}, minmax(0, 1fr))`);
  return (
    <div
      aria-hidden
      className="grid-picture"
      data-fit={slot.columnMin ? "" : undefined}
      style={{ gridTemplateColumns: template }}
    >
      {COLUMN_KEYS.slice(0, count).map((key) => (
        <span className="grid-picture__column" key={key} />
      ))}
    </div>
  );
}

/**
 * A grid's tracks, as Framer sets them, every choice in sight: a column
 * count (or as many as fit at a least width), the columns' shape, rows set
 * out ahead or added as needed, a fixed row height, and the gap between rows.
 */
export function GridTrackFields({
  onChange,
  slot,
}: {
  onChange: Change;
  slot: ConceptSlot;
}) {
  const fit = Boolean(slot.columnMin);
  const count = slot.columns ?? SLOT_DEFAULTS.columns;
  const shapes = SHAPES[count] ?? [];
  return (
    <>
      <ColumnsPicture slot={slot} />
      <ConceptField label="Columns" wide>
        <Segmented
          label="Columns by"
          onChange={(mode) =>
            onChange(
              mode === AUTO_FIT
                ? { columnMin: slot.columnMin || 240, columnWidths: undefined }
                : { columnMin: 0 }
            )
          }
          options={[
            { label: "Count", title: "A set number of columns", value: COUNT },
            {
              label: "As many as fit",
              title: "As many as fit, each at least a width",
              value: AUTO_FIT,
            },
          ]}
          value={fit ? AUTO_FIT : COUNT}
        />
      </ConceptField>
      {fit ? (
        <NumberField
          label="Least column width"
          max={SLOT_LIMITS.columnMin[1]}
          min={40}
          onChange={(columnMin) => onChange({ columnMin })}
          value={slot.columnMin ?? 240}
        />
      ) : (
        <>
          <ConceptField label="How many" wide>
            <Segmented
              label="Column count"
              onChange={(n) =>
                onChange({ columns: Number(n), columnWidths: undefined })
              }
              options={COUNTS.map((n) => ({ label: n, value: n }))}
              value={String(count)}
            />
          </ConceptField>
          {shapes.length ? (
            <ConceptField label="Shape" wide>
              <Segmented
                label="Column shape"
                onChange={(widths) =>
                  onChange({
                    columnWidths: widths === EQUAL ? undefined : widths,
                  })
                }
                options={[
                  {
                    label: "Equal",
                    title: "Every column the same",
                    value: EQUAL,
                  },
                  ...shapes.map((shape) => ({
                    label: shape.label,
                    title: shape.title,
                    value: shape.widths,
                  })),
                ]}
                value={slot.columnWidths ?? EQUAL}
              />
            </ConceptField>
          ) : null}
          <ColumnWidthsField onChange={onChange} slot={slot} />
        </>
      )}
      <NumberField
        label="Rows (0: as many as needed)"
        max={SLOT_LIMITS.rows[1]}
        min={0}
        onChange={(rows) => onChange({ rows: rows || undefined })}
        value={slot.rows ?? 0}
      />
      <NumberField
        label="Row height (0: fits)"
        max={SLOT_LIMITS.rowHeight[1]}
        onChange={(rowHeight) => onChange({ rowHeight })}
        value={slot.rowHeight ?? 0}
      />
    </>
  );
}

/**
 * Each column's width, in order: "2fr 1fr", "320px 1fr", "40% 60%". Empty
 * goes back to equal columns. Kept as typed until it reads as widths.
 */
function ColumnWidthsField({
  onChange,
  slot,
}: {
  onChange: Change;
  slot: ConceptSlot;
}) {
  const [draft, setDraft] = useState(slot.columnWidths ?? "");
  useEffect(() => setDraft(slot.columnWidths ?? ""), [slot.columnWidths]);
  const commit = () => {
    const widths = cleanColumnWidths(draft);
    if (!draft.trim()) {
      onChange({ columnWidths: undefined });
    } else if (widths) {
      onChange({
        columns: widths.split(" ").length,
        columnWidths: widths,
      });
    }
  };
  return (
    <ConceptField label="Custom widths" wide>
      <Input
        aria-label="Column widths"
        onBlur={commit}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            commit();
          }
        }}
        placeholder="Equal. Or 2fr 1fr, 320px 1fr"
        size="sm"
        value={draft}
      />
    </ConceptField>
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
