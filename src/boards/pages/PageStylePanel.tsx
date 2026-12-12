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
import type { BrandKitDoc } from "../../../config/brandKit.js";
import type { GridPlacement } from "../../../config/conceptGridItem.js";
import {
  type ConceptSlot,
  SLOT_DEFAULTS,
} from "../../../config/conceptSlots.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { PageStyleLook } from "./PageStyleLook";
import {
  bumpKey,
  Choice,
  Group,
  Pixels,
  Row,
  StyleBrand,
} from "./PageStyleParts";
import { PositionGroup, SizeGroup } from "./PageStyleSize";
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

const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Math.round(n)));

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
  slots = [],
}: {
  element: ReviewConceptElement;
  layers: readonly ReviewConceptElement[];
  onChange: (patch: Patch) => void;
  slots?: readonly ConceptSlot[];
}) {
  const slot = element.group;
  const parent = [
    ...layers.flatMap((layer) => [
      layer.group,
      ...Object.values(layer.slots ?? {}),
    ]),
    ...slots,
  ].find((s) => s?.elements.some((child) => child.id === element.id));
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
            <div className="style-panel__pair">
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
              <Pixels
                label="Columns spanned"
                onChange={(n) =>
                  place({ columnSpan: clamp(n ?? 1, 1, columns) })
                }
                placeholder="1"
                unit="col"
                value={cell.columnSpan}
              />
            </div>
          </Row>
          <Row label="Row span" set={(cell.rowSpan ?? 1) > 1}>
            <div className="style-panel__pair">
              <Choice
                label="Row span"
                onChange={(rowSpan) => place({ rowSpan })}
                options={[1, 2, 3].map((n) => ({
                  label: String(n),
                  value: n,
                }))}
                value={cell.rowSpan ?? 1}
              />
              <Pixels
                label="Rows spanned"
                onChange={(n) => place({ rowSpan: clamp(n ?? 1, 1, 256) })}
                placeholder="1"
                unit="row"
                value={cell.rowSpan}
              />
            </div>
          </Row>
          <Row label="Start" set={Boolean(cell.column || cell.row)}>
            <div className="style-panel__pair">
              <Pixels
                label="Start column"
                onChange={(n) =>
                  place({
                    column: n === undefined ? undefined : clamp(n, 1, columns),
                  })
                }
                placeholder="Auto"
                unit="col"
                value={cell.column}
              />
              <Pixels
                label="Start row"
                onChange={(n) =>
                  place({ row: n === undefined ? undefined : clamp(n, 1, 256) })
                }
                placeholder="Auto"
                unit="row"
                value={cell.row}
              />
            </div>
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
        <>
          <Row label="Columns" set>
            <Pixels
              label="Columns"
              // A count set here wins: a least column width (a pasted or
              // auto-fit grid's) would decide the count instead.
              onChange={(n) =>
                set({ columnMin: 0, columns: clamp(n ?? 1, 1, 12) })
              }
              unit="col"
              value={slot.columns}
            />
          </Row>
          <Row label="Widths" set={Boolean(slot.columnWidths)}>
            <input
              aria-label="Column widths"
              className="style-panel__select"
              defaultValue={slot.columnWidths ?? ""}
              key={slot.columnWidths ?? ""}
              onBlur={(e) =>
                set({
                  columnMin: 0,
                  columnWidths: e.target.value.trim() || undefined,
                })
              }
              placeholder="Even, or 2fr 1fr"
              title="Each column's width: 2fr 1fr, 320px 1fr, 40% 60%"
            />
          </Row>
        </>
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
            onKeyDown={(e) =>
              bumpKey(e, (n) => onChange(withPadding(element, side, n)))
            }
            step={1}
            type="number"
            value={paddingOf(element, side)}
          />
        ))}
        <span aria-hidden className="style-panel__box-core" />
      </div>
    </Group>
  );
}

export function PageStylePanel({
  element,
  layers,
  onChange,
  showSize = true,
  look = false,
  slots,
  brandDoc,
}: {
  element: ReviewConceptElement;
  /** The page's layers, to find the grid this one sits in. */
  layers: readonly ReviewConceptElement[];
  /** Slots that are no layer's: a section's own, a Story chapter's. */
  slots?: readonly ConceptSlot[];
  /** The page's brand kit: its colours, offered as variables. */
  brandDoc?: BrandKitDoc | null;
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
      <LayoutGroup
        element={element}
        layers={layers}
        onChange={onChange}
        slots={slots}
      />
      <SpacingGroup element={element} onChange={onChange} />
      {showSize ? <SizeGroup element={element} onChange={onChange} /> : null}
      {showSize ? (
        <PositionGroup element={element} onChange={onChange} />
      ) : null}
      {/* A group always has its fill, corners, border and shadow here. */}
      {look || element.kind === "group" ? (
        <StyleBrand.Provider value={brandDoc ?? null}>
          <PageStyleLook element={element} onChange={onChange} />
        </StyleBrand.Provider>
      ) : null}
    </section>
  );
}
