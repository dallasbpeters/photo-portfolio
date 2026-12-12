import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignHorizontalJustifyStart,
  AlignHorizontalSpaceAround,
  AlignHorizontalSpaceBetween,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  AlignVerticalSpaceAround,
  AlignVerticalSpaceBetween,
  ArrowDown,
  ArrowRight,
  type LucideIcon,
  StretchHorizontal,
  StretchVertical,
} from "lucide-react";
import type { GridPlacement } from "../../../config/conceptGridItem.js";
import type {
  ItemSize,
  LayoutItem,
} from "../../../config/conceptLayoutItem.js";
import {
  type ConceptSlot,
  SLOT_DEFAULTS,
} from "../../../config/conceptSlots.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { PageStyleLook } from "./PageStyleLook";
import { Choice, Group, Pixels, Row } from "./PageStyleParts";
import "./PageStylePanel.css";

/**
 * A layer's style in one dense panel, as BYQ's builder lays it out: its
 * layout (block, stack or grid, direction, gap, distribute, align, and its
 * span in a grid around it), its padding drawn as a box, and its size. A
 * setting changed from its default has its label marked, and its group a
 * dot, so what was set stands out from what was left.
 */

type Patch = Partial<ReviewConceptElement>;
type Slot = ConceptSlot;

type Kind = "block" | "stack" | "grid";

/** A plain column: no gap, its layers full width, from the top. */
const isBlock = (slot: Slot) =>
  (slot.layout ?? "column") === "column" &&
  !slot.gap &&
  (slot.align ?? "stretch") === "stretch" &&
  (slot.justify ?? "start") === "start";

const kindOf = (slot: Slot): Kind => {
  if (slot.layout === "grid") {
    return "grid";
  }
  return isBlock(slot) ? "block" : "stack";
};

const DISTRIBUTE = [
  ["start", "Start"],
  ["center", "Center"],
  ["end", "End"],
  ["between", "Space between"],
  ["around", "Space around"],
  ["evenly", "Space evenly"],
] as const;
const DOWN_ICONS: LucideIcon[] = [
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalSpaceBetween,
  AlignVerticalSpaceAround,
  AlignVerticalDistributeCenter,
];
const ACROSS_ICONS: LucideIcon[] = [
  AlignHorizontalJustifyStart,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignHorizontalSpaceBetween,
  AlignHorizontalSpaceAround,
  AlignHorizontalDistributeCenter,
];
const ALIGN = [
  ["start", "Start"],
  ["center", "Center"],
  ["end", "End"],
  ["stretch", "Stretch"],
] as const;
/** In a column the layers line up across; in a row, up and down. */
const ALIGN_IN_COLUMN: LucideIcon[] = [
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  StretchHorizontal,
];
const ALIGN_IN_ROW: LucideIcon[] = [
  AlignStartHorizontal,
  AlignCenterHorizontal,
  AlignEndHorizontal,
  StretchVertical,
];

function LayoutGroup({
  element,
  layers,
  onChange,
}: {
  element: ReviewConceptElement;
  layers: readonly ReviewConceptElement[];
  onChange: (patch: Patch) => void;
}) {
  const slot = element.group;
  const parent = layers
    .flatMap((layer) => [layer.group, ...Object.values(layer.slots ?? {})])
    .find((s) => s?.elements.some((child) => child.id === element.id));
  const inGrid = parent?.layout === "grid";
  if (!(slot || inGrid)) {
    return null;
  }
  const kind = slot ? kindOf(slot) : "block";
  const columns = parent?.columns ?? SLOT_DEFAULTS.columns;
  const cell = element.gridPlacement ?? {};
  const place = (patch: GridPlacement) =>
    onChange({ gridPlacement: { ...cell, ...patch } });
  const changed =
    Boolean(slot && kind !== "block") ||
    (cell.columnSpan ?? 1) > 1 ||
    (cell.rowSpan ?? 1) > 1;
  return (
    <Group set={changed} title="Layout">
      {slot ? <SlotLayoutFields onChange={onChange} slot={slot} /> : null}
      {inGrid ? (
        <>
          <Row label="Span" set={(cell.columnSpan ?? 1) > 1}>
            <Choice
              label="Span"
              onChange={(columnSpan) => place({ columnSpan })}
              options={[
                { label: "1", value: 1 },
                { label: "2", value: Math.min(2, columns) },
                { label: "All", value: columns },
              ]}
              value={cell.columnSpan ?? 1}
            />
          </Row>
          <Row label="Row span" set={(cell.rowSpan ?? 1) > 1}>
            <Choice
              label="Row span"
              onChange={(rowSpan) => place({ rowSpan })}
              options={[1, 2, 3].map((n) => ({ label: String(n), value: n }))}
              value={cell.rowSpan ?? 1}
            />
          </Row>
        </>
      ) : null}
    </Group>
  );
}

/** A group's own layout: its type, direction, columns, gap and alignment. */
function SlotLayoutFields({
  slot,
  onChange,
}: {
  slot: Slot;
  onChange: (patch: Patch) => void;
}) {
  const set = (patch: Partial<Slot>) =>
    onChange({ group: { ...slot, ...patch } });
  const kind = kindOf(slot);
  const row = slot.layout === "row";
  return (
    <>
      <Row label="Type" set={kind !== "block"}>
        <Choice<Kind>
          label="Type"
          onChange={(next) => {
            if (next === "block") {
              set({
                align: "stretch",
                gap: 0,
                justify: "start",
                layout: "column",
              });
            } else if (next === "grid") {
              set({ columns: slot.columns ?? 2, layout: "grid" });
            } else {
              set({ gap: slot.gap || 16, layout: "column" });
            }
          }}
          options={[
            { label: "Block", value: "block" },
            { label: "Stack", value: "stack" },
            { label: "Grid", value: "grid" },
          ]}
          value={kind}
        />
      </Row>
      {kind === "stack" ? (
        <Row label="Direction" set={row}>
          <Choice
            label="Direction"
            onChange={(layout) => set({ layout })}
            options={[
              { icon: ArrowRight, label: "Across", value: "row" as const },
              { icon: ArrowDown, label: "Down", value: "column" as const },
            ]}
            value={row ? "row" : "column"}
          />
        </Row>
      ) : null}
      {kind === "grid" ? (
        <Row label="Columns" set>
          <Pixels
            label="Columns"
            onChange={(n) =>
              set({ columns: Math.max(1, Math.min(12, n ?? 1)) })
            }
            value={slot.columns}
          />
        </Row>
      ) : null}
      {kind === "block" ? null : (
        <Row label="Gap" set={Boolean(slot.gap)}>
          <Pixels
            label="Gap"
            onChange={(gap) => set({ gap: gap ?? 0 })}
            value={slot.gap}
          />
        </Row>
      )}
      {kind === "stack" ? (
        <Row label="Distribute" set={(slot.justify ?? "start") !== "start"}>
          <Choice
            label="Distribute"
            onChange={(justify) => set({ justify })}
            options={DISTRIBUTE.map(([value, label], i) => ({
              icon: (row ? ACROSS_ICONS : DOWN_ICONS)[i],
              label,
              value,
            }))}
            value={slot.justify ?? "start"}
          />
        </Row>
      ) : null}
      {kind === "block" ? null : (
        <Row label="Align" set={(slot.align ?? "stretch") !== "stretch"}>
          <Choice
            label="Align"
            onChange={(align) => set({ align })}
            options={ALIGN.map(([value, label], i) => ({
              icon: (row ? ALIGN_IN_ROW : ALIGN_IN_COLUMN)[i],
              label,
              value,
            }))}
            value={slot.align ?? "stretch"}
          />
        </Row>
      )}
    </>
  );
}

const SIDES = [
  ["paddingTop", "Top"],
  ["paddingRight", "Right"],
  ["paddingBottom", "Bottom"],
  ["paddingLeft", "Left"],
] as const;
type Side = (typeof SIDES)[number][0];

/** The padding of a group (each side) or of a layer (across and down). */
const down = (side: Side) => side === "paddingTop" || side === "paddingBottom";

/**
 * The padding of a group (each side its own, or the one value across or
 * down behind it) or of a layer (across and down).
 */
const paddingOf = (element: ReviewConceptElement, side: Side): number => {
  const slot = element.group;
  if (slot) {
    return slot[side] ?? (down(side) ? slot.paddingY : slot.paddingX) ?? 0;
  }
  return down(side) ? element.paddingY : element.paddingX;
};

const withPadding = (
  element: ReviewConceptElement,
  side: Side,
  value: number
): Patch => {
  if (element.group) {
    // Every side written out, so the three not typed keep what they show.
    const sides = Object.fromEntries(
      SIDES.map(([each]) => [each, paddingOf(element, each)])
    );
    return { group: { ...element.group, ...sides, [side]: value } };
  }
  return down(side) ? { paddingY: value } : { paddingX: value };
};

function SpacingGroup({
  element,
  onChange,
}: {
  element: ReviewConceptElement;
  onChange: (patch: Patch) => void;
}) {
  const set = SIDES.some(([side]) => paddingOf(element, side) > 0);
  return (
    <Group set={set} title="Spacing">
      <div className="style-panel__box">
        <span className="style-panel__box-name">Padding</span>
        {SIDES.map(([side, name]) => (
          <input
            aria-label={`Padding ${name.toLowerCase()}`}
            className="style-panel__box-side"
            data-side={side}
            key={side}
            min={0}
            onChange={(e) =>
              onChange(
                withPadding(
                  element,
                  side,
                  Number.isFinite(e.target.valueAsNumber)
                    ? e.target.valueAsNumber
                    : 0
                )
              )
            }
            type="number"
            value={paddingOf(element, side)}
          />
        ))}
        <span aria-hidden className="style-panel__box-core" />
      </div>
    </Group>
  );
}

const SIZE_MODES = [
  { label: "Fill", value: "fill" as const },
  { label: "Fit", value: "fit" as const },
];

function SizeRow({
  label,
  onChange,
  size,
}: {
  label: string;
  onChange: (size: ItemSize | undefined) => void;
  size: ItemSize | undefined;
}) {
  return (
    <Row label={label} set={Boolean(size)}>
      <div className="style-panel__pair">
        <Choice
          label={label}
          onChange={(mode) =>
            onChange(size?.mode === mode ? undefined : { mode })
          }
          options={SIZE_MODES}
          value={
            size?.mode === "fill" || size?.mode === "fit"
              ? size.mode
              : undefined
          }
        />
        <Pixels
          label={label}
          onChange={(value) =>
            onChange(value === undefined ? undefined : { mode: "fixed", value })
          }
          placeholder="Auto"
          value={size?.mode === "fixed" ? size.value : undefined}
        />
      </div>
    </Row>
  );
}

function SizeGroup({
  element,
  onChange,
}: {
  element: ReviewConceptElement;
  onChange: (patch: Patch) => void;
}) {
  const item: LayoutItem = element.layoutItem ?? {};
  const set = (patch: Partial<LayoutItem>) => {
    const next = Object.fromEntries(
      Object.entries({ ...item, ...patch }).filter(([, v]) => v !== undefined)
    ) as LayoutItem;
    onChange({ layoutItem: Object.keys(next).length ? next : undefined });
  };
  return (
    <Group
      set={Boolean(
        item.width || item.height || item.maxWidth || item.minHeight
      )}
      title="Size"
    >
      <SizeRow
        label="Width"
        onChange={(width) => set({ width })}
        size={item.width}
      />
      <SizeRow
        label="Height"
        onChange={(height) => set({ height })}
        size={item.height}
      />
      <Row label="Max width" set={item.maxWidth !== undefined}>
        <Pixels
          label="Max width"
          onChange={(maxWidth) => set({ maxWidth })}
          placeholder="None"
          value={item.maxWidth}
        />
      </Row>
      <Row label="Min height" set={item.minHeight !== undefined}>
        <Pixels
          label="Min height"
          onChange={(minHeight) => set({ minHeight })}
          value={item.minHeight}
        />
      </Row>
    </Group>
  );
}

const POSITIONS = [
  { label: "In the flow", value: "relative" as const },
  { label: "Pinned", value: "absolute" as const },
  { label: "Sticky", value: "sticky" as const },
];
const PINS = ["top", "right", "bottom", "left"] as const;

/** Where a layer in a stack sits: in the flow, pinned in its group, sticky. */
function PositionGroup({
  element,
  onChange,
}: {
  element: ReviewConceptElement;
  onChange: (patch: Patch) => void;
}) {
  const item: LayoutItem = element.layoutItem ?? {};
  const type = item.position ?? "relative";
  const set = (patch: Partial<LayoutItem>) => {
    const next = Object.fromEntries(
      Object.entries({ ...item, ...patch }).filter(([, v]) => v !== undefined)
    ) as LayoutItem;
    onChange({ layoutItem: Object.keys(next).length ? next : undefined });
  };
  return (
    <Group set={type !== "relative" || Boolean(item.z)} title="Position">
      <Row label="Type" set={type !== "relative"}>
        <Choice
          label="Position type"
          onChange={(position) =>
            set(
              position === "relative"
                ? {
                    bottom: undefined,
                    left: undefined,
                    position: undefined,
                    right: undefined,
                    top: undefined,
                  }
                : { position, top: item.top ?? 0 }
            )
          }
          options={POSITIONS}
          value={type}
        />
      </Row>
      {type === "relative" ? null : (
        <Row label="Pins" set>
          <div className="style-panel__pins">
            {PINS.map((pin) => (
              <input
                aria-label={`Pin ${pin}`}
                key={pin}
                onChange={(e) =>
                  set({
                    [pin]:
                      e.target.value === ""
                        ? undefined
                        : e.target.valueAsNumber,
                  })
                }
                placeholder="auto"
                title={pin}
                type="number"
                value={item[pin] ?? ""}
              />
            ))}
          </div>
        </Row>
      )}
      <Row label="Z-index" set={Boolean(item.z)}>
        <Pixels
          label="Z-index"
          onChange={(z) => set({ z: z || undefined })}
          unit="z"
          value={item.z}
        />
      </Row>
    </Group>
  );
}

export function PageStylePanel({
  element,
  layers,
  onChange,
  showSize = true,
  look = false,
}: {
  element: ReviewConceptElement;
  /** The page's layers, to find the grid this one sits in. */
  layers: readonly ReviewConceptElement[];
  onChange: (patch: Patch) => void;
  /** Off for a layer its box on the page sizes. */
  showSize?: boolean;
  /**
   * Its type, fill, corners, border and shadow too: for a layer that
   * follows no kit style (one that does is set by what its style allows).
   */
  look?: boolean;
}) {
  return (
    <section aria-label="Style" className="style-panel">
      <LayoutGroup element={element} layers={layers} onChange={onChange} />
      <SpacingGroup element={element} onChange={onChange} />
      {showSize ? <SizeGroup element={element} onChange={onChange} /> : null}
      {showSize ? (
        <PositionGroup element={element} onChange={onChange} />
      ) : null}
      {look ? <PageStyleLook element={element} onChange={onChange} /> : null}
    </section>
  );
}
